-- project-store's persistence in the identity database: a DECLARATION DRAFT, not applied anywhere.
-- The owner's decision of 2026-12-23 (docs/sla/product-contract.md, Project documents in identity): a project's documents are kept and
-- read by digest in the identity database, through the declared catalogue command project-store.
-- Run it from the API catalogue's SQL view on sfx-identity-database (execute-estate-sql, each batch between GO lines in its own
-- transaction), on the owner's word. It runs again cleanly: the table is created only where it is absent, each procedure is created or
-- altered, and the grants are granted again, so a second apply, or one after a partial apply, succeeds and leaves the same objects.
--
-- Who runs the procedures: project-store's store step, through sql-database-reader on sfx-identity-database (form.mjs prepare). The
-- identity reader holds the database role sfx_evidence_runtime, the role sfx-api grants EXECUTE on the identity procedures its reader
-- runs (sfx-api declarations/28-read-run-timing.identity.sql and 29-list-retained-runs.identity.sql). So both procedures are granted to
-- that role, and the read-back tests that role, never the principal that applies this script.
--
-- A project document is kept by its caller, its project, its kind and the SHA-256 of its UTF-8 bytes: written only where nothing is
-- kept under the same four, read back, and answered with the digest of what was read. Nothing here is a declaration or a run: the
-- estate keeps declarations, and the identity database keeps identity, runs, evidence and a project's documents.
--
-- Collations: id columns are Latin1_General_100_BIN2, like evidence.run's; text is encoded and decoded through a table variable whose
-- column is Latin1_General_100_BIN2_UTF8, never CONVERT ... COLLATE, which re-encodes from code page 1252. Every test of a request's
-- words is case-exact (COLLATE Latin1_General_100_BIN2), because the database's default, CI_AS, would take SHA256: for sha256:.
IF OBJECT_ID(N'evidence.project_document', N'U') IS NULL
BEGIN
  CREATE TABLE evidence.project_document (
    principal_id uniqueidentifier NOT NULL,
    project_id varchar(80) COLLATE Latin1_General_100_BIN2 NOT NULL,
    kind varchar(80) COLLATE Latin1_General_100_BIN2 NOT NULL,
    digest char(64) COLLATE Latin1_General_100_BIN2 NOT NULL,
    contract_id varchar(80) COLLATE Latin1_General_100_BIN2 NOT NULL,
    body varbinary(max) NOT NULL,
    kept_at datetimeoffset(7) NOT NULL CONSTRAINT df_project_document_kept_at DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT pk_project_document PRIMARY KEY (principal_id, project_id, kind, digest)
  );
END;
GO
-- keep: { principalId, request: { operation: 'keep', project, kind, contract, digest, text } }. One row, its value column:
-- KEPT or REUSED with the digest asked for, the address, the bytes and the digest of what was read back; CONFLICT where the same bytes
-- are kept under another contract; MISMATCH where the text's digest isn't the one asked for; INVALID for any other request.
CREATE OR ALTER PROCEDURE evidence.keep_project_document @input nvarchar(max)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  DECLARE @r TABLE(operation nvarchar(20), project nvarchar(200), kind nvarchar(200), contract nvarchar(200), digest nvarchar(200), text nvarchar(max));
  IF ISJSON(@input) = 1
    INSERT @r(operation, project, kind, contract, digest, text)
    SELECT operation, project, kind, contract, digest, text FROM OPENJSON(@input, '$.request')
    WITH (operation nvarchar(20) '$.operation', project nvarchar(200) '$.project', kind nvarchar(200) '$.kind', contract nvarchar(200) '$.contract',
          digest nvarchar(200) '$.digest', text nvarchar(max) '$.text');
  DECLARE @principal uniqueidentifier = CASE WHEN ISJSON(@input) = 1 THEN TRY_CONVERT(uniqueidentifier, JSON_VALUE(@input, '$.principalId')) END;
  DECLARE @project varchar(80), @kind varchar(80), @contract varchar(80), @asked varchar(71);
  SELECT @project = project, @kind = kind, @contract = contract, @asked = digest FROM @r
  WHERE operation COLLATE Latin1_General_100_BIN2 = N'keep' AND text IS NOT NULL
    AND LEN(project) BETWEEN 1 AND 80 AND project COLLATE Latin1_General_100_BIN2 NOT LIKE '%[^-A-Za-z0-9]%'
    AND LEN(kind) BETWEEN 1 AND 80 AND kind COLLATE Latin1_General_100_BIN2 NOT LIKE '%[^-.a-z0-9]%'
    AND LEN(contract) BETWEEN 1 AND 80 AND contract COLLATE Latin1_General_100_BIN2 NOT LIKE '%[^-.a-z0-9]%'
    AND LEN(digest) = 71 AND LEFT(digest, 7) COLLATE Latin1_General_100_BIN2 = N'sha256:' AND SUBSTRING(digest, 8, 64) COLLATE Latin1_General_100_BIN2 NOT LIKE '%[^0-9a-f]%';
  IF @principal IS NULL OR @project IS NULL
  BEGIN
    SELECT (SELECT N'INVALID' AS status FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS value;
    RETURN;
  END;
  DECLARE @u TABLE(v varchar(max) COLLATE Latin1_General_100_BIN2_UTF8 NOT NULL);
  INSERT @u(v) SELECT text FROM @r;
  DECLARE @body varbinary(max) = (SELECT CONVERT(varbinary(max), v) FROM @u);
  DECLARE @hex char(64) = LOWER(CONVERT(char(64), HASHBYTES('SHA2_256', @body), 2));
  IF N'sha256:' + @hex <> @asked COLLATE Latin1_General_100_BIN2
  BEGIN
    SELECT (SELECT N'MISMATCH' AS status, @project AS project, @kind AS kind, N'sha256:' + @hex AS digest FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS value;
    RETURN;
  END;
  BEGIN TRANSACTION;
  INSERT evidence.project_document(principal_id, project_id, kind, digest, contract_id, body)
  SELECT @principal, @project, @kind, @hex, @contract, @body
  WHERE NOT EXISTS (SELECT 1 FROM evidence.project_document WITH (UPDLOCK, HOLDLOCK)
                    WHERE principal_id = @principal AND project_id = @project AND kind = @kind AND digest = @hex);
  DECLARE @stored int = @@ROWCOUNT;
  COMMIT;
  DECLARE @back varbinary(max), @kept varchar(80);
  SELECT @back = body, @kept = contract_id FROM evidence.project_document
  WHERE principal_id = @principal AND project_id = @project AND kind = @kind AND digest = @hex;
  SELECT (SELECT CASE WHEN @kept <> @contract THEN N'CONFLICT' WHEN @stored = 1 THEN N'KEPT' ELSE N'REUSED' END AS status,
                 @project AS project, @kind AS kind, @kept AS contract, N'sha256:' + @hex AS digest,
                 CONCAT(N'projects/', @project, N'/', @kind, N'/', @hex, N'.json') AS at, DATALENGTH(@back) AS bytes,
                 N'sha256:' + LOWER(CONVERT(char(64), HASHBYTES('SHA2_256', @back), 2)) AS [read]
          FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS value;
END;
GO
-- read: { principalId, request: { operation: 'read', project, kind, digest } }. FOUND with the text decoded from the bytes kept and the
-- digest of those bytes; ABSENT where nothing is kept under the four; INVALID for any other request.
CREATE OR ALTER PROCEDURE evidence.read_project_document @input nvarchar(max)
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @principal uniqueidentifier = CASE WHEN ISJSON(@input) = 1 THEN TRY_CONVERT(uniqueidentifier, JSON_VALUE(@input, '$.principalId')) END;
  DECLARE @project varchar(80), @kind varchar(80), @hex char(64);
  IF ISJSON(@input) = 1
    SELECT @project = project, @kind = kind, @hex = SUBSTRING(digest, 8, 64) FROM OPENJSON(@input, '$.request')
    WITH (operation nvarchar(20) '$.operation', project nvarchar(200) '$.project', kind nvarchar(200) '$.kind', digest nvarchar(200) '$.digest')
    WHERE operation COLLATE Latin1_General_100_BIN2 = N'read'
      AND LEN(project) BETWEEN 1 AND 80 AND project COLLATE Latin1_General_100_BIN2 NOT LIKE '%[^-A-Za-z0-9]%'
      AND LEN(kind) BETWEEN 1 AND 80 AND kind COLLATE Latin1_General_100_BIN2 NOT LIKE '%[^-.a-z0-9]%'
      AND LEN(digest) = 71 AND LEFT(digest, 7) COLLATE Latin1_General_100_BIN2 = N'sha256:' AND SUBSTRING(digest, 8, 64) COLLATE Latin1_General_100_BIN2 NOT LIKE '%[^0-9a-f]%';
  IF @principal IS NULL OR @project IS NULL
  BEGIN
    SELECT (SELECT N'INVALID' AS status FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS value;
    RETURN;
  END;
  DECLARE @back varbinary(max), @kept varchar(80);
  SELECT @back = body, @kept = contract_id FROM evidence.project_document
  WHERE principal_id = @principal AND project_id = @project AND kind = @kind AND digest = @hex;
  IF @back IS NULL
  BEGIN
    SELECT (SELECT N'ABSENT' AS status, @project AS project, @kind AS kind, N'sha256:' + @hex AS digest FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS value;
    RETURN;
  END;
  DECLARE @t TABLE(v varchar(max) COLLATE Latin1_General_100_BIN2_UTF8 NOT NULL);
  INSERT @t(v) VALUES (@back);
  SELECT (SELECT N'FOUND' AS status, @project AS project, @kind AS kind, @kept AS contract, N'sha256:' + @hex AS digest,
                 CONCAT(N'projects/', @project, N'/', @kind, N'/', @hex, N'.json') AS at, DATALENGTH(@back) AS bytes,
                 N'sha256:' + LOWER(CONVERT(char(64), HASHBYTES('SHA2_256', @back), 2)) AS [read],
                 (SELECT CONVERT(nvarchar(max), v) FROM @t) AS text
          FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS value;
END;
GO
-- The identity reader runs both procedures through the role it holds. A grant already made is made again without error.
GRANT EXECUTE ON OBJECT::evidence.keep_project_document TO sfx_evidence_runtime;
GRANT EXECUTE ON OBJECT::evidence.read_project_document TO sfx_evidence_runtime;
GO
-- Read back: the three objects, and whether sfx_evidence_runtime, the role the identity reader holds, may run each procedure: EXECUTE
-- granted to it on the procedure, the evidence schema or the database, and denied on none of them. The role's members are listed, so
-- the reader's own principal can be found among them. applied_by is only who ran this script; it says nothing of who may run the procedures.
SELECT o.name, o.type_desc, N'sfx_evidence_runtime' AS runner,
       CASE WHEN o.type <> 'P' THEN NULL
            WHEN r.id IS NOT NULL
             AND EXISTS (SELECT 1 FROM sys.database_permissions p WHERE p.grantee_principal_id = r.id AND p.permission_name = N'EXECUTE' AND p.state IN ('G', 'W')
                           AND ((p.class = 1 AND p.major_id = o.object_id) OR (p.class = 3 AND p.major_id = o.schema_id) OR p.class = 0))
             AND NOT EXISTS (SELECT 1 FROM sys.database_permissions p WHERE p.grantee_principal_id = r.id AND p.permission_name = N'EXECUTE' AND p.state = 'D'
                               AND ((p.class = 1 AND p.major_id = o.object_id) OR (p.class = 3 AND p.major_id = o.schema_id) OR p.class = 0))
            THEN 1 ELSE 0 END AS runner_may_execute,
       (SELECT STRING_AGG(CONVERT(nvarchar(max), m.name), N', ') FROM sys.database_role_members rm
        JOIN sys.database_principals m ON m.principal_id = rm.member_principal_id WHERE rm.role_principal_id = r.id) AS runner_members,
       USER_NAME() AS applied_by
FROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id
CROSS APPLY (SELECT DATABASE_PRINCIPAL_ID(N'sfx_evidence_runtime') AS id) r
WHERE s.name = N'evidence' AND o.name IN (N'project_document', N'keep_project_document', N'read_project_document');
