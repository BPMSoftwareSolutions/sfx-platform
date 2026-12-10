-- The estate's one persistence contract: a finished declaration, stored as given against the digest the catalogue expects.
-- The catalogue compiles, composes, digests and checks it whole. The estate only stores it, and answers what it stored.
-- Each stored generation keeps its place in order, so a declaration that returns to an earlier document is stored again.
CREATE TABLE model.declaration_document (
  ordinal bigint IDENTITY(1,1) NOT NULL,
  capability_id nvarchar(200) COLLATE Latin1_General_100_BIN2 NOT NULL,
  digest char(71) COLLATE Latin1_General_100_BIN2 NOT NULL,
  follows char(71) COLLATE Latin1_General_100_BIN2 NULL,
  document nvarchar(max) NOT NULL,
  stored_at datetime2(3) NOT NULL CONSTRAINT df_declaration_document_stored_at DEFAULT (sysutcdatetime()),
  CONSTRAINT pk_declaration_document PRIMARY KEY (ordinal)
);
GO
CREATE INDEX ix_declaration_document_capability ON model.declaration_document (capability_id, ordinal DESC) INCLUDE (digest);
GO
CREATE INDEX ix_declaration_document_digest ON model.declaration_document (digest);
GO
-- STORED with the digest stored; UNCHANGED when it is already the capability's current declaration; STALE_DIGEST with the
-- current digest when the catalogue expected another. The check and the store are one unit.
CREATE PROCEDURE model.store_declaration
  @capability_id nvarchar(200),
  @digest char(71),
  @expected char(71) = NULL,
  @document nvarchar(max)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  BEGIN TRANSACTION;
  DECLARE @current char(71) = (SELECT TOP (1) digest FROM model.declaration_document WITH (UPDLOCK, HOLDLOCK)
    WHERE capability_id = @capability_id ORDER BY ordinal DESC);
  IF @current = @digest
  BEGIN
    COMMIT;
    SELECT N'UNCHANGED' AS outcome, @digest AS digest;
    RETURN;
  END;
  IF ISNULL(@current, N'') <> ISNULL(@expected, N'')
  BEGIN
    COMMIT;
    SELECT N'STALE_DIGEST' AS outcome, @current AS digest;
    RETURN;
  END;
  INSERT INTO model.declaration_document (capability_id, digest, follows, document)
  VALUES (@capability_id, @digest, @current, @document);
  COMMIT;
  SELECT N'STORED' AS outcome, @digest AS digest;
END;
GO
-- Read back: both objects, and whether the principal the catalogue's reader runs as may run the procedure. The reader runs
-- as the estate database's own declared provider, which creates these objects here, so no grant to another principal is made.
SELECT o.name, o.type_desc, HAS_PERMS_BY_NAME(N'model.store_declaration', N'OBJECT', N'EXECUTE') AS can_execute, USER_NAME() AS principal
FROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id
WHERE s.name = N'model' AND o.name IN (N'declaration_document', N'store_declaration');
