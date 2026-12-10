-- author-capability's store: the finished declaration through the estate's persistence contract (model.store_declaration),
-- then read back by its digest. @input is {capabilityId, digest, expectedDigest, document}: document is the declaration's
-- canonical JSON text, exactly as its digest was minted over it. The estate composes nothing; it stores the text as given.
-- The answer is one JSON value {status, digest, follows, stored}: stored is the text the estate holds under the digest, which
-- the catalogue compares with what it sent. A STALE_DIGEST answer carries the current digest and no text.
SET NOCOUNT ON;
DECLARE @capability nvarchar(200), @digest char(71), @expected char(71), @document nvarchar(max);
SELECT @capability = capabilityId, @digest = digest, @expected = expectedDigest, @document = document
FROM OPENJSON(@input) WITH (capabilityId nvarchar(200) '$.capabilityId', digest char(71) '$.digest',
  expectedDigest char(71) '$.expectedDigest', document nvarchar(max) '$.document');
DECLARE @stored TABLE (outcome nvarchar(20) NOT NULL, digest char(71) COLLATE Latin1_General_100_BIN2 NULL);
INSERT INTO @stored (outcome, digest)
EXEC model.store_declaration @capability_id = @capability, @digest = @digest, @expected = @expected, @document = @document;
SELECT (
  SELECT s.outcome AS status, s.digest, d.follows, CASE WHEN s.outcome <> N'STALE_DIGEST' THEN d.document END AS stored
  FROM @stored s
  OUTER APPLY (SELECT TOP (1) follows, document FROM model.declaration_document
               WHERE capability_id = @capability AND digest = s.digest ORDER BY ordinal DESC) d
  FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) AS value;
