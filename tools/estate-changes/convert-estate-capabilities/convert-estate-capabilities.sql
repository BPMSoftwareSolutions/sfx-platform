SET NOCOUNT ON;
DECLARE @estate bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1), @d int = 0;
DECLARE @m TABLE (n int IDENTITY PRIMARY KEY, namespace_id nvarchar(400) COLLATE Latin1_General_100_BIN2, capability_id nvarchar(400) COLLATE Latin1_General_100_BIN2,
  asked varchar(71), depth int, capability_pk bigint, version_pk bigint, digest varchar(71), root nvarchar(400), graph nvarchar(max), feature_pk bigint, owned int, matched int, same int, named int, literal int);
DECLARE @t TABLE (n int PRIMARY KEY, source_digest varchar(71), body varchar(max) COLLATE Latin1_General_100_BIN2_UTF8);
DECLARE @c TABLE (n int, capability_id nvarchar(400) COLLATE Latin1_General_100_BIN2, PRIMARY KEY (n, capability_id));
DECLARE @p TABLE (n int, port nvarchar(400), names nvarchar(400) COLLATE Latin1_General_100_BIN2, target nvarchar(400) COLLATE Latin1_General_100_BIN2);
DECLARE @w TABLE (n int, target nvarchar(400) COLLATE Latin1_General_100_BIN2, fixed bit);
INSERT @m (namespace_id, capability_id, asked, depth)
SELECT namespaceId, capabilityId, MAX(definitionDigest), 0 FROM OPENJSON(@input, '$.capabilities') WITH (namespaceId nvarchar(400), capabilityId nvarchar(400), definitionDigest varchar(71)) GROUP BY namespaceId, capabilityId;
WHILE EXISTS (SELECT 1 FROM @m WHERE depth = @d) AND @d < 12
BEGIN
  UPDATE @m SET capability_pk = c.capability_pk, version_pk = ec.capability_version_pk, digest = 'sha256:' + LOWER(CONVERT(varchar(64), cv.definition_digest, 2)), root = g.root_scenario_id, graph = g.graph_source,
    owned = (SELECT COUNT(*) FROM model.capability_scenario s WHERE s.capability_version_pk = ec.capability_version_pk)
  FROM @m m JOIN model.identity_namespace n ON n.namespace_id = m.namespace_id JOIN model.capability c ON c.namespace_pk = n.namespace_pk AND c.capability_id = m.capability_id
  JOIN model.estate_capability ec ON ec.estate_model_pk = @estate AND ec.capability_pk = c.capability_pk JOIN model.capability_version cv ON cv.capability_version_pk = ec.capability_version_pk
  OUTER APPLY analysis.capability_graph_source(m.capability_id, 0, m.namespace_id) g
  WHERE m.depth = @d;
  INSERT @p SELECT m.n, b.portId, b.names, b.target FROM @m m CROSS APPLY OPENJSON(m.graph, '$.interfaceAuthority.portBindings') WITH (portId nvarchar(400), names nvarchar(400) '$.configuration.capabilityIdPath', target nvarchar(400) '$.configuration.estateProvider.capabilityId') b WHERE m.depth = @d AND b.names IS NOT NULL;
  DELETE FROM @w;
  WITH walk AS (
    SELECT m.n, j.[key] AS k, j.value AS v, j.type AS t FROM @m m CROSS APPLY OPENJSON(m.graph) j WHERE m.depth = @d AND j.[key] COLLATE Latin1_General_100_BIN2 IN ('interfaceAuthority', 'semanticTransformations')
    UNION ALL SELECT w.n, j.[key], j.value, j.type FROM walk w CROSS APPLY OPENJSON(w.v) j WHERE w.t IN (4, 5) AND j.type IN (4, 5))
  INSERT @w SELECT w.n, JSON_VALUE(w.v, '$.value'), CASE WHEN JSON_VALUE(w.v, '$.op') = 'literal' THEN 1 ELSE 0 END FROM walk w WHERE w.t = 5 AND JSON_VALUE(w.v, '$.op') IS NOT NULL
    AND EXISTS (SELECT 1 FROM @p p WHERE p.n = w.n AND p.names = w.k COLLATE Latin1_General_100_BIN2)
  OPTION (MAXRECURSION 200);
  INSERT @w SELECT m.n, cut.literal, 1 FROM @m m CROSS APPLY OPENJSON(m.graph, '$.interfaceAuthority.portBindings') WITH (st nvarchar(max) '$.configuration.statement') b
    CROSS APPLY (SELECT DISTINCT p.names FROM @p p WHERE p.n = m.n AND p.names IS NOT NULL AND p.target IS NULL) p CROSS APPLY (SELECT CHARINDEX(''' AS ' + p.names + ',', b.st) AS z) e
    CROSS APPLY (SELECT CASE WHEN e.z > 1 THEN RIGHT(LEFT(b.st, e.z - 1), CHARINDEX('''', REVERSE(LEFT(b.st, e.z - 1))) - 1) END AS literal) cut WHERE m.depth = @d AND e.z > 1 AND cut.literal NOT LIKE '%[^a-z0-9.-]%';
  UPDATE @m SET named = (SELECT COUNT(*) FROM OPENJSON(m.graph, '$.executionAuthorities') a CROSS APPLY OPENJSON(a.value, '$.operations') WITH (portId nvarchar(400)) o WHERE EXISTS (SELECT 1 FROM @p p WHERE p.n = m.n AND p.port = o.portId AND p.names IS NOT NULL AND p.target IS NULL)),
    literal = (SELECT COUNT(*) FROM @w w WHERE w.n = m.n AND w.fixed = 1 AND NOT EXISTS (SELECT 1 FROM @p p WHERE p.n = m.n AND p.target = w.target)) FROM @m m WHERE m.depth = @d AND m.graph IS NOT NULL;
  INSERT @c SELECT n, target FROM @w WHERE fixed = 1 AND target IS NOT NULL UNION SELECT p.n, p.target FROM @p p JOIN @m m ON m.n = p.n AND m.depth = @d WHERE p.target IS NOT NULL;
  INSERT @m (namespace_id, capability_id, depth) SELECT DISTINCT 'sidefx:capabilities', c.capability_id, @d + 1 FROM @c c WHERE NOT EXISTS (SELECT 1 FROM @m m WHERE m.capability_id = c.capability_id);
  SET @d = @d + 1;
END;
UPDATE @m SET feature_pk = f.feature_version_pk, matched = (SELECT COUNT(*) FROM model.capability_scenario s JOIN model.feature_scenario fs ON fs.feature_version_pk = f.feature_version_pk AND fs.scenario_version_pk = s.scenario_version_pk WHERE s.capability_version_pk = m.version_pk),
  same = (SELECT COUNT(*) FROM model.capability_scenario s JOIN model.feature_scenario fs ON fs.feature_version_pk = f.feature_version_pk AND fs.scenario_pk = s.scenario_pk WHERE s.capability_version_pk = m.version_pk)
FROM @m m CROSS APPLY (SELECT TOP (1) x.feature_version_pk FROM (
  SELECT 1 AS k, cf.feature_version_pk FROM model.capability_feature cf WHERE cf.capability_version_pk = m.version_pk AND cf.binding_role = 'CANONICAL'
  UNION ALL SELECT 2, e.feature_version_pk FROM model.estate_capability_feature e WHERE e.estate_model_pk = @estate AND e.capability_pk = m.capability_pk AND e.binding_role = 'CANONICAL') x ORDER BY x.k, x.feature_version_pk DESC) f;
INSERT @t SELECT m.n, 'sha256:' + LOWER(CONVERT(varchar(64), s.content_digest, 2)), s.content_bytes
FROM @m m JOIN model.feature_version fv ON fv.feature_version_pk = m.feature_pk JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk = fv.semantic_object_definition_pk
JOIN source.content_object e ON e.content_object_pk = d.canonical_content_pk JOIN source.content_object s ON s.content_digest = CONVERT(binary(32), JSON_VALUE(CONVERT(nvarchar(max), CONVERT(varchar(max), e.content_bytes)), '$.semantics.content_digest'), 2)
WHERE HASHBYTES('SHA2_256', s.content_bytes) = s.content_digest;
DECLARE @g TABLE (n int, gap varchar(40), says nvarchar(1000));
INSERT @g SELECT n, 'NOT_FOUND', N'The estate has no capability of this name.' FROM @m WHERE capability_pk IS NULL
UNION ALL SELECT n, 'CHANGED', N'It changed after you chose it.' FROM @m WHERE asked IS NOT NULL AND digest IS NOT NULL AND asked <> digest
UNION ALL SELECT n, 'NO_SCENARIO', N'It is a provider port. It has no scenario to run.' FROM @m WHERE capability_pk IS NOT NULL AND owned = 0
UNION ALL SELECT n, 'SEJ_MISSING', N'The estate gives no SEJ for it.' FROM @m WHERE owned > 0 AND graph IS NULL
UNION ALL SELECT m.n, 'GHERKIN_MISSING', N'It has no canonical Gherkin.' FROM @m m WHERE m.owned > 0 AND NOT EXISTS (SELECT 1 FROM @t t WHERE t.n = m.n)
UNION ALL SELECT m.n, 'GHERKIN_EARLIER', N'Its Gherkin is for an earlier revision of its scenarios.' FROM @m m JOIN @t t ON t.n = m.n WHERE m.matched < m.owned AND m.same = m.owned
UNION ALL SELECT m.n, 'GHERKIN_INCOMPLETE', CONCAT(N'Its Gherkin leaves out ', m.owned - m.same, N' of its ', m.owned, N' scenarios.') FROM @m m JOIN @t t ON t.n = m.n WHERE m.same < m.owned
UNION ALL SELECT m.n, 'GHERKIN_MISMATCH', CONCAT(N'Its Gherkin does not describe it. It names the contract ', MIN(SUBSTRING(x.line, CHARINDEX(':', x.line) + 1, 400)), N', which its SEJ does not have.') FROM @m m JOIN @t t ON t.n = m.n
  CROSS APPLY (SELECT TRIM(REPLACE(value, CHAR(13), '')) AS line FROM STRING_SPLIT(t.body, CHAR(10)) WHERE value LIKE '%@input-contract:%' OR value LIKE '%@outcome-contract:%') x
  WHERE JSON_QUERY(m.graph, '$.contractAuthorities.contracts') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM OPENJSON(m.graph, '$.contractAuthorities.contracts') k WHERE k.[key] COLLATE Latin1_General_100_BIN2 = CONVERT(nvarchar(400), SUBSTRING(x.line, CHARINDEX(':', x.line) + 1, 400)) COLLATE Latin1_General_100_BIN2) GROUP BY m.n
UNION ALL SELECT m.n, 'CALL_OPEN', CONCAT(N'It chooses which capability to call while it runs, at ', m.named - m.literal, N' of its steps.') FROM @m m WHERE m.named > m.literal;
DECLARE @f TABLE (n int, kind varchar(10), path nvarchar(900) COLLATE Latin1_General_100_BIN2, body nvarchar(max), PRIMARY KEY (n, kind));
WITH s AS (SELECT m.n, CASE WHEN (SELECT COUNT(*) FROM @m x WHERE x.capability_id = m.capability_id) > 1 THEN CONCAT(REPLACE(m.namespace_id, ':', '-'), '/', m.capability_id) ELSE m.capability_id END AS stem, m.graph, m.version_pk FROM @m m)
INSERT @f SELECT s.n, 'feature', CONCAT('features/', s.stem, '.feature'), t.body FROM s JOIN @t t ON t.n = s.n
UNION ALL SELECT s.n, 'sej', CONCAT('circuits/', s.stem, '.graph.json'), s.graph FROM s WHERE s.graph IS NOT NULL
UNION ALL SELECT s.n, 'fixtures', CONCAT('fixtures/', s.stem, '.json'), x.body FROM s CROSS APPLY (SELECT (SELECT f.fixture_id AS fixtureId, f.fixture_profile AS fixtureProfile, 'sha256:' + LOWER(CONVERT(varchar(64), f.definition_digest, 2)) AS definitionDigest,
    JSON_QUERY(CONVERT(nvarchar(max), CONVERT(varchar(max), co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8), '$.semantics') AS document
  FROM model.fixture f JOIN model.capability_version cv ON cv.capability_version_pk = s.version_pk AND f.owner_definition_pk = cv.semantic_object_definition_pk
  JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk = f.semantic_object_definition_pk JOIN source.content_object co ON co.content_object_pk = d.canonical_content_pk ORDER BY f.fixture_id FOR JSON PATH) AS body) x WHERE x.body IS NOT NULL;
SELECT (SELECT 'convert-estate-capabilities-result.v1' AS contractId,
  CASE WHEN NOT EXISTS (SELECT 1 FROM @m WHERE depth = 0 AND graph IS NOT NULL) THEN 'NOT_CONVERTED' WHEN EXISTS (SELECT 1 FROM @g) THEN 'PARTLY_CONVERTED' ELSE 'CONVERTED' END AS status,
  @estate AS estateModel,
  (SELECT m.namespace_id AS namespaceId, m.capability_id AS capabilityId, m.digest AS definitionDigest, m.root AS rootScenarioId, CONVERT(bit, CASE WHEN m.depth = 0 THEN 1 ELSE 0 END) AS chosen,
     JSON_QUERY(COALESCE((SELECT '[' + STRING_AGG(CONVERT(nvarchar(max), '"' + STRING_ESCAPE(c.capability_id, 'json') + '"'), ',') WITHIN GROUP (ORDER BY c.capability_id) + ']' FROM @c c WHERE c.n = m.n), '[]')) AS calls,
     JSON_QUERY(COALESCE((SELECT '[' + STRING_AGG(CONVERT(nvarchar(max), '"' + STRING_ESCAPE(x.capability_id, 'json') + '"'), ',') WITHIN GROUP (ORDER BY x.capability_id) + ']' FROM @c c JOIN @m x ON x.n = c.n WHERE c.capability_id = m.capability_id), '[]')) AS calledBy,
     (SELECT f.path FROM @f f WHERE f.n = m.n AND f.kind = 'feature') AS feature, (SELECT t.source_digest FROM @t t WHERE t.n = m.n) AS featureDigest,
     (SELECT f.path FROM @f f WHERE f.n = m.n AND f.kind = 'sej') AS sej,
     'sha256:' + LOWER(CONVERT(varchar(64), HASHBYTES('SHA2_256', CONVERT(varbinary(max), CONVERT(varchar(max), m.graph COLLATE Latin1_General_100_BIN2_UTF8))), 2)) AS sejDigest,
     (SELECT f.path FROM @f f WHERE f.n = m.n AND f.kind = 'fixtures') AS fixtures
   FROM @m m ORDER BY m.n FOR JSON PATH, INCLUDE_NULL_VALUES) AS capabilities,
  JSON_QUERY(COALESCE((SELECT m.capability_id AS capabilityId, m.namespace_id AS namespaceId, g.gap, g.says FROM @g g JOIN @m m ON m.n = g.n ORDER BY m.n, g.gap FOR JSON PATH), '[]')) AS gaps,
  JSON_QUERY(COALESCE((SELECT f.path, f.body AS text FROM @f f ORDER BY f.path FOR JSON PATH), '[]')) AS files
 FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS value;
