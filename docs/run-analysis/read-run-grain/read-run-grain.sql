-- read-run-grain: one page of a grain of the identity database (GET /sfx/v1/run-grains/{grain}?query=<query>), the matched population's
-- exact count, its groups, the chart's days, the search box's suggestions and the statement it ran, through the declared
-- sql-database-reader. Reads only. Run analysis's Explorer, Analyze and Compare draw it, held to
-- live-circuit/circuit/run-analysis/contracts/grain-answer.schema.json.
--
-- @g is the command's data, written in by form.mjs: grains.json's columns and SQL, and look.json's zones. The query is data. It is
-- parsed here and never pasted into SQL: every value it carries is bound as a parameter (@me, @now, @frozen_at, @from, @to, @zone, @h…,
-- @wd…, @id…, @d…, @w…, @f…, @a…, @take), and the batch that runs the statement declares each from the parameters' JSON. Only the
-- grains' own SQL, the parameters' names and numbers this batch counts are written into the statement.
--
-- The answer is one JSON value:
--   {status: OK, body}         body is the grain's answer
--   {status: INVALID, code}    a query it cannot read
--   {status: UNHELD, need}     a grain, or a time field, filter, sort or grouping of it, whose store the identity database does not
--                              hold yet, and the need that makes it
--   {status: FAILED, number, message}  the database refused the statement it made (a value its column cannot hold, say), as it said
SET NOCOUNT ON;
DECLARE @g nvarchar(max) = N'@@DATA@@';
DECLARE @nl nchar(1) = NCHAR(10), @nlAnd nvarchar(16) = NCHAR(10) + N'  AND ', @nlOr nvarchar(16) = NCHAR(10) + N'    OR ';
DECLARE @me nvarchar(100), @grain nvarchar(64), @q nvarchar(max);
SELECT @me = principalId, @grain = grain, @q = query
  FROM OPENJSON(@input) WITH (principalId nvarchar(100) '$.principalId', grain nvarchar(64) '$.grain', query nvarchar(max) '$.query');
DECLARE @gr nvarchar(max) = CASE WHEN LEN(@grain) BETWEEN 1 AND 32 AND @grain NOT LIKE N'%[^a-z]%' COLLATE Latin1_General_BIN2
                                THEN JSON_QUERY(@g, N'$.grains.' + @grain) END;
IF @gr IS NULL OR TRY_CONVERT(uniqueidentifier, @me) IS NULL OR ISJSON(@q) = 0 OR LEFT(LTRIM(@q), 1) <> N'{'
BEGIN SELECT N'{"status":"INVALID","code":"RUN_GRAIN_QUERY_INVALID"}' AS value; RETURN; END;

-- A grain whose store the identity database does not hold is answered as that, with the need that makes it.
DECLARE @need nvarchar(64) = (SELECT TOP (1) need FROM OPENJSON(@gr, N'$.reads') WITH (object nvarchar(256), type nvarchar(4), need nvarchar(64))
                               WHERE OBJECT_ID(object, type) IS NULL);
IF @need IS NOT NULL
BEGIN SELECT CONCAT(N'{"status":"UNHELD","need":"', STRING_ESCAPE(@need, 'json'), N'"}') AS value; RETURN; END;

-- The grain: its columns (an id, how it is drawn, its expression), what it reads FROM, its unique key and the rest of its SQL.
-- A heap: a key here would sort the columns' SQL on the way in, and that sort asks the database for memory on every read.
DECLARE @c TABLE(id nvarchar(64) NOT NULL, ord int NOT NULL, kind nvarchar(16), expr nvarchar(max));
INSERT @c(id, ord, kind, expr)
SELECT id, CONVERT(int, [key]), kind, CASE WHEN kind = N'bool' AND [sql] IS NOT NULL THEN N'CAST(' + [sql] + N' AS bit)' ELSE [sql] END
  FROM OPENJSON(@gr, N'$.columns') AS j CROSS APPLY OPENJSON(j.value) WITH (id nvarchar(64), kind nvarchar(16), [sql] nvarchar(max));
DECLARE @from nvarchar(max), @idColumn nvarchar(64), @mine nvarchar(max), @times nvarchar(max), @text nvarchar(max), @unique nvarchar(max), @needs nvarchar(max);
SELECT @from = [from], @idColumn = idColumn, @mine = mine, @times = times, @text = [text], @unique = [unique], @needs = needs
  FROM OPENJSON(@gr) WITH ([from] nvarchar(max), idColumn nvarchar(64), mine nvarchar(max), times nvarchar(max) AS JSON,
                          [text] nvarchar(max) AS JSON, [unique] nvarchar(max) AS JSON, needs nvarchar(max) AS JSON);
DECLARE @atX nvarchar(max) = (SELECT expr FROM @c WHERE id = N'at');
DECLARE @runX nvarchar(max) = (SELECT expr FROM @c WHERE id = N'run');
DECLARE @stateX nvarchar(max) = (SELECT expr FROM @c WHERE id = N'state');
DECLARE @spanX nvarchar(max) = (SELECT N'(' + expr + N') * 10000' FROM @c WHERE id = N'elapsed' AND kind = N'span');

-- The query's members.
DECLARE @scope nvarchar(4000), @search nvarchar(max), @membership nvarchar(4000), @frozen nvarchar(4000), @groupBy nvarchar(4000),
        @zoneId nvarchar(4000), @size nvarchar(4000), @pages nvarchar(4000), @after nvarchar(max), @time nvarchar(max), @sort nvarchar(max),
        @where nvarchar(max), @chartDays nvarchar(4000), @suggest nvarchar(max);
SELECT @scope = scope, @search = search, @membership = membership, @frozen = frozenAt, @groupBy = [group], @zoneId = zone, @size = size,
       @pages = pages, @after = after, @time = [time], @sort = sort, @where = [where], @chartDays = chartDays, @suggest = suggest
  FROM OPENJSON(@q) WITH (scope nvarchar(4000), search nvarchar(max), membership nvarchar(4000), frozenAt nvarchar(4000),
                          [group] nvarchar(4000), zone nvarchar(4000), size nvarchar(4000) '$.page.size', pages nvarchar(4000) '$.page.pages',
                          after nvarchar(max) '$.page.after' AS JSON, [time] nvarchar(max) AS JSON, sort nvarchar(max) AS JSON,
                          [where] nvarchar(max) AS JSON, chartDays nvarchar(4000) '$.chart.days', suggest nvarchar(max) AS JSON);
DECLARE @bad nvarchar(64) = NULL, @unheld nvarchar(64) = NULL;
DECLARE @tz nvarchar(128) = CASE WHEN @zoneId IS NULL THEN JSON_VALUE(@g, N'$.zones.utc')
                                 WHEN @zoneId NOT LIKE N'%[^a-z]%' COLLATE Latin1_General_BIN2 AND LEN(@zoneId) <= 32
                                 THEN JSON_VALUE(@g, N'$.zones.' + @zoneId) END;
DECLARE @take bigint = TRY_CONVERT(bigint, @size) * TRY_CONVERT(bigint, COALESCE(@pages, N'1'));
IF @tz IS NULL OR COALESCE(@scope, N'all') NOT IN (N'all', N'mine') OR COALESCE(@membership, N'live') NOT IN (N'live', N'frozen')
   OR TRY_CONVERT(bigint, @size) < 1 OR TRY_CONVERT(bigint, COALESCE(@pages, N'1')) < 1 OR @take IS NULL OR @take > 2147483647
   OR (@scope = N'mine' AND @mine IS NULL)
  SET @bad = N'RUN_GRAIN_QUERY_INVALID';

-- The instant the answer stands at: the database's now, or the frozen membership's instant when that is earlier.
DECLARE @at datetimeoffset(7) = SYSDATETIMEOFFSET(), @frozenAt datetimeoffset(7) = NULL;
IF @membership = N'frozen'
BEGIN
  SET @frozenAt = TRY_CONVERT(datetimeoffset(7), @frozen, 127);
  IF @frozenAt IS NULL SET @bad = N'RUN_GRAIN_QUERY_INVALID' ELSE IF @frozenAt < @at SET @at = @frozenAt;
END;

-- The parameters: name, type, the value as JSON, and whether the statement shown names it.
DECLARE @p TABLE(n int IDENTITY(1, 1) PRIMARY KEY, name nvarchar(40) NOT NULL UNIQUE, typ nvarchar(32) NOT NULL, v nvarchar(max) NOT NULL);
DECLARE @iso nvarchar(40);
SET @iso = CONVERT(nvarchar(27), CAST(SWITCHOFFSET(@at, '+00:00') AS datetime2(7)), 126) + N'Z';
INSERT @p(name, typ, v) VALUES (N'@now', N'datetimeoffset(7)', N'"' + @iso + N'"');
-- Claims always belong to the caller, including the All view, just as in read-run-claim.
IF @scope = N'mine' OR @grain = N'claims' INSERT @p(name, typ, v) VALUES (N'@me', N'uniqueidentifier', N'"' + @me + N'"');
IF @frozenAt IS NOT NULL
  INSERT @p(name, typ, v) VALUES (N'@frozen_at', N'datetimeoffset(7)', N'"' + CONVERT(nvarchar(27), CAST(SWITCHOFFSET(@frozenAt, '+00:00') AS datetime2(7)), 126) + N'Z"');

DECLARE @w TABLE(n int IDENTITY(1, 1) PRIMARY KEY, txt nvarchar(max) NOT NULL);
IF @scope = N'mine' INSERT @w(txt) VALUES (@mine);
IF @frozenAt IS NOT NULL INSERT @w(txt) VALUES (@atX + N' <= @frozen_at');

-- The time filter: its field's expression, its interval (a rolling one frozen at @now), and its recurring hours and weekdays.
DECLARE @tfield nvarchar(4000), @tfrom nvarchar(4000), @tto nvarchar(4000), @rolling nvarchar(4000), @hours nvarchar(max), @weekdays nvarchar(max);
SELECT @tfield = field, @tfrom = [from], @tto = [to], @rolling = rolling, @hours = hours, @weekdays = weekdays
  FROM OPENJSON(COALESCE(@time, N'{}')) WITH (field nvarchar(4000), [from] nvarchar(4000), [to] nvarchar(4000), rolling nvarchar(4000),
                                              hours nvarchar(max) AS JSON, weekdays nvarchar(max) AS JSON);
SET @tfield = COALESCE(@tfield, JSON_VALUE(@g, N'$.timeField'));
DECLARE @tX nvarchar(max) = CASE WHEN @tfield = JSON_VALUE(@g, N'$.timeField') OR @tfield = N'overlap' THEN @atX
                                 WHEN @tfield NOT LIKE N'%[^a-z]%' COLLATE Latin1_General_BIN2 AND LEN(@tfield) <= 32
                                 THEN COALESCE(JSON_VALUE(@times, N'$.' + @tfield), CASE WHEN JSON_VALUE(@needs, N'$.' + @tfield) IS NULL THEN @atX END) END;
IF @tX IS NULL AND @tfield NOT LIKE N'%[^a-z]%' COLLATE Latin1_General_BIN2 AND LEN(@tfield) <= 32 SET @unheld = JSON_VALUE(@needs, N'$.' + @tfield);
IF @tX IS NULL AND @unheld IS NULL SET @bad = N'RUN_GRAIN_QUERY_INVALID';
DECLARE @fromT datetimeoffset(7) = NULL, @toT datetimeoffset(7) = NULL;
IF @rolling IS NOT NULL
BEGIN
  DECLARE @ms bigint = TRY_CONVERT(bigint, TRY_CONVERT(float, @rolling));
  IF @ms IS NULL OR @ms < 0 SET @bad = N'RUN_GRAIN_QUERY_INVALID'
  ELSE SELECT @toT = @at, @fromT = DATEADD(MILLISECOND, -CAST(@ms % 1000 AS int), DATEADD(SECOND, -CAST(@ms / 1000 AS int), @at));
END
ELSE
BEGIN
  IF @tfrom IS NOT NULL BEGIN SET @fromT = TRY_CONVERT(datetimeoffset(7), @tfrom, 127); IF @fromT IS NULL SET @bad = N'RUN_GRAIN_QUERY_INVALID'; END;
  IF @tto IS NOT NULL BEGIN SET @toT = TRY_CONVERT(datetimeoffset(7), @tto, 127); IF @toT IS NULL SET @bad = N'RUN_GRAIN_QUERY_INVALID'; END;
END;
IF @fromT IS NOT NULL INSERT @p(name, typ, v) VALUES (N'@from', N'datetimeoffset(7)', N'"' + CONVERT(nvarchar(27), CAST(SWITCHOFFSET(@fromT, '+00:00') AS datetime2(7)), 126) + N'Z"');
IF @toT IS NOT NULL INSERT @p(name, typ, v) VALUES (N'@to', N'datetimeoffset(7)', N'"' + CONVERT(nvarchar(27), CAST(SWITCHOFFSET(@toT, '+00:00') AS datetime2(7)), 126) + N'Z"');
IF @tfield = N'overlap'
BEGIN
  DECLARE @endX nvarchar(max) = COALESCE(JSON_VALUE(@times, N'$.ended'), @atX);
  IF @toT IS NOT NULL INSERT @w(txt) VALUES (@atX + N' < @to');
  IF @fromT IS NOT NULL INSERT @w(txt) VALUES (N'(' + @endX + N' IS NULL OR ' + @endX + N' >= @from)');
END
ELSE IF @tX IS NOT NULL
BEGIN
  IF @fromT IS NOT NULL INSERT @w(txt) VALUES (@tX + N' >= @from');
  IF @toT IS NOT NULL INSERT @w(txt) VALUES (@tX + N' < @to');
END;
IF @hours IS NOT NULL OR @weekdays IS NOT NULL INSERT @p(name, typ, v) VALUES (N'@zone', N'nvarchar(max)', N'"' + STRING_ESCAPE(@tz, 'json') + N'"');
IF @hours IS NOT NULL
BEGIN
  DECLARE @h0 int = TRY_CONVERT(int, JSON_VALUE(@hours, N'$[0]')), @h1 int = TRY_CONVERT(int, JSON_VALUE(@hours, N'$[1]'));
  IF @h0 IS NULL OR @h1 IS NULL SET @bad = N'RUN_GRAIN_QUERY_INVALID'
  ELSE
  BEGIN
    INSERT @p(name, typ, v) VALUES (N'@h1', N'bigint', CONVERT(nvarchar(12), @h0)), (N'@h2', N'bigint', CONVERT(nvarchar(12), @h1));
    INSERT @w(txt) VALUES (N'DATEPART(HOUR, ' + @atX + N' AT TIME ZONE @zone) >= @h1 AND DATEPART(HOUR, ' + @atX + N' AT TIME ZONE @zone) < @h2');
  END;
END;
IF @weekdays IS NOT NULL
BEGIN
  IF EXISTS (SELECT 1 FROM OPENJSON(@weekdays) WHERE type <> 2 OR TRY_CONVERT(int, value) IS NULL) OR NOT EXISTS (SELECT 1 FROM OPENJSON(@weekdays))
    SET @bad = N'RUN_GRAIN_QUERY_INVALID'
  ELSE
  BEGIN
    INSERT @p(name, typ, v) SELECT N'@wd' + CONVERT(nvarchar(12), [key] + 1), N'bigint', CONVERT(nvarchar(12), TRY_CONVERT(int, value)) FROM OPENJSON(@weekdays);
    -- 1900-01-07 was a Sunday: a day's number from it, modulo 7, is its weekday from Sunday's 0.
    INSERT @w(txt) SELECT N'DATEDIFF(DAY, ''19000107'', CAST(' + @atX + N' AT TIME ZONE @zone AS date)) % 7 IN ('
                          + STRING_AGG(CAST(N'@wd' + CONVERT(nvarchar(12), [key] + 1) AS nvarchar(max)), N', ') WITHIN GROUP (ORDER BY CONVERT(int, [key])) + N')'
                     FROM OPENJSON(@weekdays);
  END;
END;

-- The search: ids (whole, or eight hex characters on), digests and words, as the page's searchOf reads them.
DECLARE @parts TABLE(n int PRIMARY KEY, p nvarchar(4000), kind nvarchar(8) NULL, v nvarchar(4000) NULL);
INSERT @parts(n, p)
SELECT CONVERT(int, [key]), value
  FROM OPENJSON(N'["' + REPLACE(STRING_ESCAPE(TRANSLATE(COALESCE(@search, N''), NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + N',;', N'       '), 'json'), N' ', N'","') + N'"]')
 WHERE value <> N'';
UPDATE @parts SET v = LOWER(p);
-- An id: eight hex digits, then up to three groups of a hyphen and four, then a hyphen and up to twelve.
UPDATE x SET kind = N'id'
  FROM @parts AS x
 WHERE LEN(x.v) >= 8 AND LEFT(x.v, 8) NOT LIKE N'%[^0-9a-f]%' COLLATE Latin1_General_BIN2
   AND (LEN(x.v) = 8 OR (SUBSTRING(x.v, 9, 1) = N'-' AND SUBSTRING(x.v, 10, 4000) NOT LIKE N'%[^0-9a-f-]%' COLLATE Latin1_General_BIN2
        AND NOT EXISTS (SELECT 1 FROM (SELECT CONVERT(int, s.[key]) AS i, s.value AS seg, COUNT(*) OVER () AS k
                                         FROM OPENJSON(N'["' + REPLACE(SUBSTRING(x.v, 10, 4000), N'-', N'","') + N'"]') AS s) AS z
                         WHERE z.k > 4 OR (z.i < z.k - 1 AND LEN(z.seg) <> 4) OR (z.i = z.k - 1 AND LEN(z.seg) > 12))));
UPDATE @parts SET kind = N'digest', v = RIGHT(v, 64)
 WHERE kind IS NULL AND (LEN(v) = 64 OR (LEN(v) = 71 AND LEFT(v, 7) = N'sha256:') OR (LEN(v) = 66 AND LEFT(v, 2) = N'0x'))
   AND RIGHT(v, 64) NOT LIKE N'%[^0-9a-f]%' COLLATE Latin1_General_BIN2;
UPDATE @parts SET kind = N'word' WHERE kind IS NULL;
IF EXISTS (SELECT 1 FROM @parts WHERE kind = N'id')
BEGIN
  DECLARE @idX nvarchar(max) = (SELECT expr FROM @c WHERE id = @idColumn);
  IF @idX IS NULL SET @bad = N'RUN_GRAIN_QUERY_INVALID';
  INSERT @p(name, typ, v) SELECT N'@id' + CONVERT(nvarchar(12), ROW_NUMBER() OVER (ORDER BY n)), N'nvarchar(max)', N'"' + STRING_ESCAPE(v, 'json') + N'%"' FROM @parts WHERE kind = N'id';
  INSERT @w(txt) SELECT N'(' + STRING_AGG(CAST(N'CONVERT(nvarchar(400), ' + @idX + N') LIKE @id' + CONVERT(nvarchar(12), i) AS nvarchar(max)), N' OR ') WITHIN GROUP (ORDER BY i) + N')'
                   FROM (SELECT ROW_NUMBER() OVER (ORDER BY n) AS i FROM @parts WHERE kind = N'id') AS z;
END;
IF EXISTS (SELECT 1 FROM @parts WHERE kind = N'digest')
BEGIN
  INSERT @p(name, typ, v) SELECT N'@d' + CONVERT(nvarchar(12), ROW_NUMBER() OVER (ORDER BY n)), N'nvarchar(max)', N'"' + v + N'"' FROM @parts WHERE kind = N'digest';
  INSERT @w(txt) SELECT CASE WHEN @runX IS NULL THEN N'1 = 0'
                             ELSE N'(' + STRING_AGG(CAST(@runX + N' IN (' + REPLACE(JSON_VALUE(@g, N'$.digestRuns'), N'@digest', N'@d' + CONVERT(nvarchar(12), i)) + N')' AS nvarchar(max)), N' OR ') WITHIN GROUP (ORDER BY i) + N')' END
                   FROM (SELECT ROW_NUMBER() OVER (ORDER BY n) AS i FROM @parts WHERE kind = N'digest') AS z;
END;
IF EXISTS (SELECT 1 FROM @parts WHERE kind = N'word')
BEGIN
  INSERT @p(name, typ, v)
  SELECT N'@w' + CONVERT(nvarchar(12), ROW_NUMBER() OVER (ORDER BY n)), N'nvarchar(max)',
         N'"%' + STRING_ESCAPE(REPLACE(REPLACE(REPLACE(v, N'[', N'[[]'), N'%', N'[%]'), N'_', N'[_]'), 'json') + N'%"'
    FROM @parts WHERE kind = N'word';
  -- Each word in any of the grain's text expressions: one template, its parameter named for each word.
  DECLARE @anyText nvarchar(max) = (SELECT N'(' + STRING_AGG(CAST(N'LOWER(' + t.value + N') LIKE @w#' AS nvarchar(max)), N' OR ') WITHIN GROUP (ORDER BY CONVERT(int, t.[key])) + N')'
                                      FROM OPENJSON(@text) AS t);
  INSERT @w(txt)
  SELECT REPLACE(@anyText, N'@w#', N'@w' + CONVERT(nvarchar(12), z.i))
    FROM (SELECT ROW_NUMBER() OVER (ORDER BY n) AS i FROM @parts WHERE kind = N'word') AS z
   ORDER BY z.i;
END;

-- The filters: each a field, an operator and its value, or a group of them (any, all or none), to any depth.
DECLARE @nodes TABLE(path nvarchar(400) PRIMARY KEY, parent nvarchar(400), ord int, depth int, kind nvarchar(8), v nvarchar(max), txt nvarchar(max));
WITH n AS (
  SELECT CAST(j.[key] AS nvarchar(400)) COLLATE Latin1_General_BIN2 AS path, CAST(NULL AS nvarchar(400)) COLLATE Latin1_General_BIN2 AS parent, CONVERT(int, j.[key]) AS ord, 0 AS depth,
         j.value AS v, j.type AS t
    FROM OPENJSON(COALESCE(@where, N'[]')) AS j
  UNION ALL
  SELECT CAST(n.path + N'.' + c.[key] AS nvarchar(400)) COLLATE Latin1_General_BIN2, n.path, CONVERT(int, c.[key]), n.depth + 1, c.value, c.type
    FROM n
   CROSS APPLY OPENJSON(CASE WHEN n.t = 5 THEN COALESCE(JSON_QUERY(n.v, N'$.any'), JSON_QUERY(n.v, N'$.all'), JSON_QUERY(n.v, N'$.none')) END) AS c
   WHERE n.t = 5 AND n.depth < 16
)
INSERT @nodes(path, parent, ord, depth, kind, v)
SELECT path, parent, ord, depth,
       CASE WHEN t <> 5 THEN N'bad' WHEN JSON_QUERY(v, N'$.any') IS NOT NULL THEN N'any' WHEN JSON_QUERY(v, N'$.all') IS NOT NULL THEN N'all'
            WHEN JSON_QUERY(v, N'$.none') IS NOT NULL THEN N'none' ELSE N'leaf' END, v
  FROM n;
IF EXISTS (SELECT 1 FROM @nodes WHERE kind = N'bad') SET @bad = N'RUN_GRAIN_QUERY_INVALID';
DECLARE @fn int = 0, @path nvarchar(400), @lv nvarchar(max), @field nvarchar(4000), @op nvarchar(4000), @val nvarchar(max), @vt int,
        @fx nvarchar(max), @fk nvarchar(16), @txt nvarchar(max), @typ nvarchar(32), @lit nvarchar(max), @nulls bit, @k int, @list nvarchar(max);
DECLARE @vals TABLE(i int PRIMARY KEY, v nvarchar(max), t int, typ nvarchar(32), lit nvarchar(max));
DECLARE leaf CURSOR LOCAL FAST_FORWARD FOR SELECT path, v FROM @nodes WHERE kind = N'leaf' ORDER BY path;
OPEN leaf;
FETCH NEXT FROM leaf INTO @path, @lv;
WHILE @@FETCH_STATUS = 0 AND @bad IS NULL AND @unheld IS NULL
BEGIN
  SELECT @field = NULL, @op = NULL, @val = NULL, @vt = NULL, @fx = NULL, @fk = NULL, @txt = NULL;
  SELECT @field = field, @op = op FROM OPENJSON(@lv) WITH (field nvarchar(4000), op nvarchar(4000));
  SELECT @val = value, @vt = type FROM OPENJSON(@lv) WHERE [key] = N'value';
  SELECT @fx = expr, @fk = kind FROM @c WHERE id = @field;
  IF @field NOT LIKE N'%[^a-zA-Z]%' COLLATE Latin1_General_BIN2 AND LEN(@field) <= 32 SET @unheld = JSON_VALUE(@needs, N'$.' + @field);
  IF @unheld IS NOT NULL BREAK;
  IF @fx IS NULL BEGIN SET @bad = N'RUN_GRAIN_QUERY_INVALID'; BREAK; END;
  -- The type each value is bound as: an instant for a time column, else as the JSON gives it.
  DELETE @vals;
  IF @vt = 4 INSERT @vals(i, v, t) SELECT CONVERT(int, [key]), value, type FROM OPENJSON(@val);
  ELSE IF @vt IS NOT NULL INSERT @vals(i, v, t) VALUES (0, @val, @vt);
  -- Each value is bound as its column's kind holds it: an instant for a time, a number for a number or a span, true or false for a
  -- bool, and text for the rest (an id compared as text), so no value is one its column cannot hold.
  UPDATE @vals SET typ = CASE
      WHEN t = 0 THEN N''
      WHEN @fk = N'time' THEN CASE WHEN t = 1 AND TRY_CONVERT(datetimeoffset(7), v, 127) IS NOT NULL THEN N'datetimeoffset(7)' END
      WHEN @fk IN (N'number', N'span') THEN CASE WHEN t = 2 THEN CASE WHEN v LIKE N'%[.eE]%' THEN N'float' ELSE N'bigint' END END
      WHEN @fk = N'bool' THEN CASE WHEN t = 3 OR (t = 2 AND v IN (N'0', N'1')) THEN N'bit' END
      WHEN t IN (1, 2) THEN N'nvarchar(max)' END;
  UPDATE @vals SET lit = CASE WHEN typ IN (N'nvarchar(max)', N'datetimeoffset(7)') THEN N'"' + STRING_ESCAPE(v, 'json') + N'"' ELSE v END;
  IF @fk = N'id' SET @fx = N'CONVERT(nvarchar(400), ' + @fx + N')';
  IF @op NOT IN (N'has', N'starts', N'like') AND EXISTS (SELECT 1 FROM @vals WHERE typ IS NULL) BEGIN SET @bad = N'RUN_GRAIN_QUERY_INVALID'; BREAK; END;
  IF @op IN (N'null', N'present') SET @txt = @fx + CASE WHEN @op = N'null' THEN N' IS NULL' ELSE N' IS NOT NULL' END
  ELSE IF @op IN (N'has', N'starts', N'like', N'gte', N'lt')
  BEGIN
    IF @vt NOT IN (1, 2, 3) BEGIN SET @bad = N'RUN_GRAIN_QUERY_INVALID'; BREAK; END;
    SET @fn += 1;
    IF @op IN (N'has', N'starts', N'like')
    BEGIN
      SET @lit = LOWER(@val);
      IF @op <> N'like' SET @lit = REPLACE(REPLACE(REPLACE(@lit, N'[', N'[[]'), N'%', N'[%]'), N'_', N'[_]');
      SET @lit = CASE @op WHEN N'has' THEN N'%' + @lit + N'%' WHEN N'starts' THEN @lit + N'%' ELSE @lit END;
      INSERT @p(name, typ, v) VALUES (N'@f' + CONVERT(nvarchar(12), @fn), N'nvarchar(max)', N'"' + STRING_ESCAPE(@lit, 'json') + N'"');
      SET @txt = N'LOWER(CONVERT(nvarchar(max), ' + @fx + N')) LIKE @f' + CONVERT(nvarchar(12), @fn);
    END
    ELSE
    BEGIN
      IF @vt NOT IN (1, 2) OR @fk = N'bool' BEGIN SET @bad = N'RUN_GRAIN_QUERY_INVALID'; BREAK; END;
      INSERT @p(name, typ, v) SELECT N'@f' + CONVERT(nvarchar(12), @fn), typ, lit FROM @vals;
      SET @txt = @fx + CASE @op WHEN N'gte' THEN N' >= @f' ELSE N' < @f' END + CONVERT(nvarchar(12), @fn);
    END;
  END
  ELSE IF @op = N'between'
  BEGIN
    IF @vt <> 4 OR (SELECT COUNT(*) FROM @vals) <> 2 OR EXISTS (SELECT 1 FROM @vals WHERE t NOT IN (1, 2)) OR @fk = N'bool' BEGIN SET @bad = N'RUN_GRAIN_QUERY_INVALID'; BREAK; END;
    INSERT @p(name, typ, v) SELECT N'@f' + CONVERT(nvarchar(12), @fn + 1 + i), typ, lit FROM @vals;
    SET @txt = @fx + N' >= @f' + CONVERT(nvarchar(12), @fn + 1) + N' AND ' + @fx + N' < @f' + CONVERT(nvarchar(12), @fn + 2);
    SET @fn += 2;
  END
  ELSE IF @op IN (N'is', N'not')
  BEGIN
    IF @vt IS NULL BEGIN SET @bad = N'RUN_GRAIN_QUERY_INVALID'; BREAK; END;
    SET @nulls = CASE WHEN EXISTS (SELECT 1 FROM @vals WHERE t = 0) THEN 1 ELSE 0 END;
    SELECT @k = COUNT(*) FROM @vals WHERE t <> 0;
    INSERT @p(name, typ, v) SELECT N'@f' + CONVERT(nvarchar(12), @fn + ROW_NUMBER() OVER (ORDER BY i)), typ, lit FROM @vals WHERE t <> 0;
    SET @list = (SELECT STRING_AGG(CAST(N'@f' + CONVERT(nvarchar(12), @fn + i) AS nvarchar(max)), N', ') WITHIN GROUP (ORDER BY i)
                                     FROM (SELECT ROW_NUMBER() OVER (ORDER BY i) AS i FROM @vals WHERE t <> 0) AS z);
    SET @fn += @k;
    -- A row with no value is not one of the values a not names: it is kept.
    SET @txt = CASE
      WHEN @op = N'is' AND @k = 0 THEN CASE WHEN @nulls = 1 THEN @fx + N' IS NULL' ELSE N'1 = 0' END
      WHEN @op = N'is' THEN CASE WHEN @nulls = 1 THEN N'(' + @fx + N' IN (' + @list + N') OR ' + @fx + N' IS NULL)' ELSE @fx + N' IN (' + @list + N')' END
      WHEN @k = 0 THEN CASE WHEN @nulls = 1 THEN @fx + N' IS NOT NULL' ELSE N'1 = 1' END
      WHEN @nulls = 1 THEN @fx + N' NOT IN (' + @list + N')'
      ELSE N'(' + @fx + N' NOT IN (' + @list + N') OR ' + @fx + N' IS NULL)' END;
  END
  ELSE BEGIN SET @bad = N'RUN_GRAIN_QUERY_INVALID'; BREAK; END;
  UPDATE @nodes SET txt = @txt WHERE path = @path;
  FETCH NEXT FROM leaf INTO @path, @lv;
END;
CLOSE leaf; DEALLOCATE leaf;
-- Each group from its members, the deepest first.
DECLARE @depth int = (SELECT MAX(depth) FROM @nodes);
WHILE @depth >= 0 AND @bad IS NULL AND @unheld IS NULL
BEGIN
  UPDATE x SET txt = CASE x.kind
      WHEN N'any' THEN COALESCE(N'(' + (SELECT STRING_AGG(CAST(m.txt AS nvarchar(max)), N' OR ') WITHIN GROUP (ORDER BY m.ord) FROM @nodes AS m WHERE m.parent = x.path) + N')', N'1 = 0')
      WHEN N'all' THEN COALESCE(N'(' + (SELECT STRING_AGG(CAST(m.txt AS nvarchar(max)), N' AND ') WITHIN GROUP (ORDER BY m.ord) FROM @nodes AS m WHERE m.parent = x.path) + N')', N'1 = 1')
      ELSE COALESCE(N'NOT (' + (SELECT STRING_AGG(CAST(m.txt AS nvarchar(max)), N' OR ') WITHIN GROUP (ORDER BY m.ord) FROM @nodes AS m WHERE m.parent = x.path) + N')', N'1 = 1') END
    FROM @nodes AS x
   WHERE x.depth = @depth AND x.kind IN (N'any', N'all', N'none');
  SET @depth -= 1;
END;
IF @bad IS NULL AND @unheld IS NULL INSERT @w(txt) SELECT txt FROM @nodes WHERE depth = 0 ORDER BY ord;

-- The order: the query's sort, or the newest first, and the unique key after it in the first key's direction.
DECLARE @k2 TABLE(n int PRIMARY KEY, field nvarchar(64), dir nvarchar(4), expr nvarchar(max), kind nvarchar(16), nullable bit);
INSERT @k2(n, field, dir, expr, kind, nullable)
SELECT CONVERT(int, s.[key]), JSON_VALUE(s.value, N'$.field'), COALESCE(JSON_VALUE(s.value, N'$.dir'), N'asc'), c.expr, c.kind, 1
  FROM OPENJSON(COALESCE(@sort, N'[]')) AS s LEFT JOIN @c AS c ON c.id = JSON_VALUE(s.value, N'$.field');
IF NOT EXISTS (SELECT 1 FROM @k2) INSERT @k2(n, field, dir, expr, kind, nullable) SELECT 0, id, N'desc', expr, kind, 1 FROM @c WHERE id = N'at';
IF @unheld IS NULL SET @unheld = (SELECT TOP (1) JSON_VALUE(@needs, N'$.' + field) FROM @k2 WHERE field NOT LIKE N'%[^a-zA-Z]%' COLLATE Latin1_General_BIN2 AND LEN(field) <= 32 AND JSON_VALUE(@needs, N'$.' + field) IS NOT NULL);
IF EXISTS (SELECT 1 FROM @k2 WHERE expr IS NULL OR dir NOT IN (N'asc', N'desc')) SET @bad = N'RUN_GRAIN_QUERY_INVALID';
DECLARE @dir0 nvarchar(4) = (SELECT TOP (1) dir FROM @k2 ORDER BY n);
INSERT @k2(n, field, dir, expr, kind, nullable)
SELECT 1000 + CONVERT(int, u.[key]), u.value, @dir0, c.expr, c.kind, 0
  FROM OPENJSON(@unique) AS u JOIN @c AS c ON c.id = u.value
 WHERE NOT EXISTS (SELECT 1 FROM @k2 AS x WHERE x.field = u.value);
DECLARE @keyX nvarchar(max) = (SELECT CASE WHEN COUNT(*) = 1 THEN N'CONVERT(nvarchar(400), ' + MAX(c.expr) + N')'
                                           ELSE N'CONCAT(' + STRING_AGG(CAST(c.expr AS nvarchar(max)), N', N'':'', ') WITHIN GROUP (ORDER BY CONVERT(int, u.[key])) + N')' END
                                 FROM OPENJSON(@unique) AS u JOIN @c AS c ON c.id = u.value);
IF @keyX IS NULL SET @bad = N'RUN_GRAIN_QUERY_INVALID';
DECLARE @order nvarchar(max) = (SELECT STRING_AGG(CAST(CASE WHEN nullable = 1 THEN N'CASE WHEN ' + expr + N' IS NULL THEN 1 ELSE 0 END, ' ELSE N'' END
                                                       + expr + CASE WHEN dir = N'desc' THEN N' DESC' ELSE N' ASC' END AS nvarchar(max)), N', ') WITHIN GROUP (ORDER BY n)
                                  FROM @k2);

-- The continuation: after the last row's sort keys and unique key, nulls last at every key.
DECLARE @afterX nvarchar(max) = NULL;
IF @after IS NOT NULL AND @bad IS NULL AND @unheld IS NULL
BEGIN
  DECLARE @ak TABLE(n int PRIMARY KEY, field nvarchar(64), dir nvarchar(4), expr nvarchar(max), nullable bit, pname nvarchar(40), isnull bit);
  INSERT @ak(n, field, dir, expr, nullable, pname, isnull)
  SELECT k.n, k.field, k.dir, k.expr, k.nullable, N'@a' + CONVERT(nvarchar(12), ROW_NUMBER() OVER (ORDER BY k.n)), CASE WHEN a.type = 0 THEN 1 ELSE 0 END
    FROM @k2 AS k LEFT JOIN OPENJSON(@after) AS a ON a.[key] = k.field COLLATE Latin1_General_BIN2;
  IF EXISTS (SELECT 1 FROM @k2 AS k WHERE NOT EXISTS (SELECT 1 FROM OPENJSON(@after) AS a WHERE a.[key] = k.field COLLATE Latin1_General_BIN2 AND a.type IN (0, 1, 2, 3)))
     OR EXISTS (SELECT 1 FROM @k2 AS k JOIN OPENJSON(@after) AS a ON a.[key] = k.field COLLATE Latin1_General_BIN2
                 WHERE a.type <> 0 AND NOT (CASE WHEN k.kind = N'time' THEN CASE WHEN a.type = 1 AND TRY_CONVERT(datetimeoffset(7), a.value, 127) IS NOT NULL THEN 1 END
                                                 WHEN k.kind IN (N'number', N'span') THEN CASE WHEN a.type = 2 THEN 1 END
                                                 WHEN k.kind = N'bool' THEN CASE WHEN a.type = 3 OR (a.type = 2 AND a.value IN (N'0', N'1')) THEN 1 END
                                                 WHEN a.type IN (1, 2) THEN 1 END = 1))
    SET @bad = N'RUN_GRAIN_QUERY_INVALID'
  ELSE
  BEGIN
    INSERT @p(name, typ, v)
    SELECT x.pname,
           CASE WHEN k.kind = N'time' THEN N'datetimeoffset(7)' WHEN k.kind = N'bool' THEN N'bit'
                WHEN k.kind IN (N'number', N'span') THEN CASE WHEN a.value LIKE N'%[.eE]%' THEN N'float' ELSE N'bigint' END ELSE N'nvarchar(max)' END,
           CASE WHEN k.kind IN (N'number', N'span', N'bool') THEN a.value ELSE N'"' + STRING_ESCAPE(a.value, 'json') + N'"' END
      FROM @ak AS x JOIN @k2 AS k ON k.n = x.n JOIN OPENJSON(@after) AS a ON a.[key] = k.field COLLATE Latin1_General_BIN2
     WHERE a.type <> 0;
    SET @afterX = (SELECT N'(' + STRING_AGG(CAST(N'(' + d.txt + N')' AS nvarchar(max)), @nlOr) WITHIN GROUP (ORDER BY d.n) + N')'
                     FROM (SELECT x.n,
                                  CONCAT((SELECT STRING_AGG(CAST(CASE WHEN e.isnull = 1 THEN e.expr + N' IS NULL' ELSE e.expr + N' = ' + e.pname END AS nvarchar(max)), N' AND ')
                                                 WITHIN GROUP (ORDER BY e.n)
                                            FROM @ak AS e WHERE e.n < x.n) + N' AND ',
                                         CASE WHEN x.nullable = 1 THEN N'(' + x.expr + CASE WHEN x.dir = N'desc' THEN N' < ' ELSE N' > ' END + x.pname + N' OR ' + x.expr + N' IS NULL)'
                                              ELSE x.expr + CASE WHEN x.dir = N'desc' THEN N' < ' ELSE N' > ' END + x.pname END) AS txt
                             FROM @ak AS x WHERE x.isnull = 0) AS d);
    SET @afterX = COALESCE(@afterX, N'1 = 0');
  END;
END;

-- The grouping: a column, or the day of the time field on the zone's clock.
DECLARE @groupX nvarchar(max) = NULL;
IF @groupBy IS NOT NULL
BEGIN
  IF @groupBy = N'day' SET @groupX = N'CONVERT(nvarchar(10), CAST(' + CASE WHEN @tfield = N'overlap' THEN @atX ELSE @tX END + N' AT TIME ZONE @x_zone AS date), 23)'
  ELSE IF @groupBy NOT LIKE N'%[^a-zA-Z]%' COLLATE Latin1_General_BIN2 AND LEN(@groupBy) <= 32 AND JSON_VALUE(@needs, N'$.' + @groupBy) IS NOT NULL
    SET @unheld = COALESCE(@unheld, JSON_VALUE(@needs, N'$.' + @groupBy))
  ELSE SET @groupX = (SELECT N'CONVERT(nvarchar(4000), ' + expr + N')' FROM @c WHERE id = @groupBy AND expr IS NOT NULL);
  IF @groupX IS NULL AND @unheld IS NULL SET @bad = N'RUN_GRAIN_QUERY_INVALID';
END;

-- The search box's suggestions: a column's values that start with the text or contain it.
DECLARE @sField nvarchar(4000), @sText nvarchar(max), @sMax nvarchar(4000), @sX nvarchar(max) = NULL, @s1 nvarchar(max), @s2 nvarchar(max);
IF @suggest IS NOT NULL
BEGIN
  SELECT @sField = field, @sText = [text], @sMax = [max] FROM OPENJSON(@suggest) WITH (field nvarchar(4000), [text] nvarchar(max), [max] nvarchar(4000));
  SET @sX = (SELECT N'CONVERT(nvarchar(4000), ' + expr + N')' FROM @c WHERE id = @sField AND expr IS NOT NULL);
  IF @sX IS NULL OR LEN(@sText) < 1 OR TRY_CONVERT(int, @sMax) IS NULL OR TRY_CONVERT(int, @sMax) < 0 SET @bad = N'RUN_GRAIN_QUERY_INVALID';
  SET @s1 = REPLACE(REPLACE(REPLACE(LOWER(@sText), N'[', N'[[]'), N'%', N'[%]'), N'_', N'[_]') + N'%';
  SET @s2 = N'%' + @s1;
END;
DECLARE @chart int = TRY_CONVERT(int, @chartDays);
IF @chartDays IS NOT NULL AND (@chart IS NULL OR @chart < 1 OR @chart > 3660 OR @atX IS NULL) SET @bad = N'RUN_GRAIN_QUERY_INVALID';

IF @unheld IS NOT NULL
BEGIN SELECT CONCAT(N'{"status":"UNHELD","need":"', STRING_ESCAPE(@unheld, 'json'), N'"}') AS value; RETURN; END;
IF @bad IS NOT NULL
BEGIN SELECT CONCAT(N'{"status":"INVALID","code":"', @bad, N'"}') AS value; RETURN; END;

-- The statement: the page, then the whole matched population counted by the database itself.
INSERT @p(name, typ, v) VALUES (N'@take', N'bigint', CONVERT(nvarchar(20), @take));
DECLARE @whole nvarchar(max) = (SELECT STRING_AGG(CAST(txt AS nvarchar(max)), @nlAnd) WITHIN GROUP (ORDER BY n) FROM @w);
DECLARE @cols nvarchar(max) = @keyX + N' AS [key]' + (SELECT STRING_AGG(CAST(@nl + N'     , ' +
      CASE WHEN expr IS NULL THEN N'NULL'
           WHEN kind = N'time' THEN N'CONVERT(nvarchar(27), CAST(SWITCHOFFSET(' + expr + N', ''+00:00'') AS datetime2(7)), 126) + N''Z'''
           WHEN kind = N'span' THEN N'(' + expr + N') * 10000'
           ELSE expr END + N' AS ' + QUOTENAME(id) AS nvarchar(max)), N'') WITHIN GROUP (ORDER BY ord) FROM @c);
DECLARE @pageWhere nvarchar(max) = CASE WHEN @whole IS NULL AND @afterX IS NULL THEN N''
                                        ELSE @nl + N' WHERE ' + CONCAT_WS(@nl + N'  AND ', @whole, @afterX) END;
DECLARE @shown nvarchar(max) = CONCAT(N'SELECT ', @cols, @nl, @from, @pageWhere, @nl, N' ORDER BY ', @order, @nl, N'OFFSET 0 ROWS FETCH NEXT @take ROWS ONLY;', @nl, @nl,
                                      N'SELECT COUNT_BIG(*) AS matched', @nl, @from, CASE WHEN @whole IS NULL THEN N'' ELSE @nl + N' WHERE ' + @whole END, N';');
DECLARE @pj nvarchar(max) = N'{' + COALESCE((SELECT STRING_AGG(CAST(N'"' + name + N'":' + v AS nvarchar(max)), N',') WITHIN GROUP (ORDER BY n) FROM @p), N'') + N'}';
-- The statement shown declares each parameter with its type and the value it ran with, so it runs as it is where it is opened.
DECLARE @head nvarchar(max) = (SELECT STRING_AGG(CAST(N'DECLARE ' + p.name + N' ' + p.typ + N' = '
                                          + CASE WHEN j.type = 0 THEN N'NULL' WHEN j.type = 1 THEN N'N''' + REPLACE(j.value, N'''', N'''''') + N''''
                                                 WHEN j.type = 3 THEN CASE WHEN j.value = N'true' THEN N'1' ELSE N'0' END ELSE j.value END + N';' AS nvarchar(max)), @nl)
                                      WITHIN GROUP (ORDER BY p.n)
                                 FROM @p AS p JOIN OPENJSON(@pj) AS j ON j.[key] COLLATE DATABASE_DEFAULT = p.name);
SET @shown = CONCAT(@head, @nl, @nl, @shown);
DECLARE @decl nvarchar(max) = (SELECT STRING_AGG(CAST(N'DECLARE ' + name + N' ' + typ + N' = (SELECT value FROM OPENJSON(@x_pj) WHERE [key] = N''' + name + N''');' AS nvarchar(max)), @nl)
                                      WITHIN GROUP (ORDER BY n) FROM @p);
DECLARE @wholeOr1 nvarchar(max) = COALESCE(@whole, N'1 = 1');
-- The batch that runs it: the page's unique keys first, in order, from what the order and the filters read alone; then the page's columns
-- for those keys only, with the keys a continuation carries, so no row outside the page is drawn. Then the count, the rows before the page
-- and the runs it names; then the groups, the chart's days and the suggestions, each over the same population.
DECLARE @uSel nvarchar(max) = (SELECT STRING_AGG(CAST(c.expr + N' AS [~u' + CONVERT(nvarchar(12), CONVERT(int, u.[key])) + N']' AS nvarchar(max)), N', ')
                                      WITHIN GROUP (ORDER BY CONVERT(int, u.[key])) FROM OPENJSON(@unique) AS u JOIN @c AS c ON c.id = u.value);
DECLARE @uOn nvarchar(max) = (SELECT STRING_AGG(CAST(N'[~q].[~u' + CONVERT(nvarchar(12), CONVERT(int, u.[key])) + N'] = ' + c.expr AS nvarchar(max)), N' AND ')
                                     WITHIN GROUP (ORDER BY CONVERT(int, u.[key])) FROM OPENJSON(@unique) AS u JOIN @c AS c ON c.id = u.value);
-- The page's keys keep their sort values ([~s…]) and are numbered after, among themselves: numbering the whole population would sort all of
-- it, where keeping the first rows in order sorts only as many as the page holds, and asks the database for no more memory than that.
DECLARE @sSel nvarchar(max) = (SELECT STRING_AGG(CAST(expr + N' AS [~s' + CONVERT(nvarchar(12), n) + N']' AS nvarchar(max)), N', ') WITHIN GROUP (ORDER BY n) FROM @k2);
DECLARE @orderQ nvarchar(max) = (SELECT STRING_AGG(CAST(CASE WHEN nullable = 1 THEN N'CASE WHEN [~q].[~s' + CONVERT(nvarchar(12), n) + N'] IS NULL THEN 1 ELSE 0 END, ' ELSE N'' END
                                                        + N'[~q].[~s' + CONVERT(nvarchar(12), n) + N']' + CASE WHEN dir = N'desc' THEN N' DESC' ELSE N' ASC' END AS nvarchar(max)), N', ')
                                         WITHIN GROUP (ORDER BY n) FROM @k2);
-- A state is one of a few words: counted as a word of the length a state has, the database sizes its memory for those words, not for
-- the 4,000 characters a JSON value may hold.
DECLARE @stN nvarchar(max) = COALESCE(N'CONVERT(nvarchar(64), ' + @stateX + N')', N'CAST(NULL AS nvarchar(64))');
DECLARE @x nvarchar(max) = CONCAT(@decl, @nl,
  N'SELECT ', @uSel, N', ', @sSel, @nl, N'  INTO #keys', @nl, @from, @pageWhere, @nl, N' ORDER BY ', @order, @nl,
  N'OFFSET 0 ROWS FETCH NEXT @take ROWS ONLY OPTION (RECOMPILE, MAXDOP 1);', @nl,
  N'SET @x_loaded = @@ROWCOUNT;', @nl,
  N'SELECT ', @cols,
  (SELECT STRING_AGG(CAST(@nl + N'     , ' + CASE WHEN kind = N'time' THEN N'CONVERT(nvarchar(27), CAST(SWITCHOFFSET(' + expr + N', ''+00:00'') AS datetime2(7)), 126) + N''Z''' ELSE expr END
                          + N' AS [~k' + CONVERT(nvarchar(12), n) + N']' AS nvarchar(max)), N'') WITHIN GROUP (ORDER BY n) FROM @k2),
  @nl, N'     , ROW_NUMBER() OVER (ORDER BY ', @orderQ, N') AS [~n]', @nl, N'  INTO #page', @nl, @from, @nl, N'  JOIN #keys AS [~q] ON ', @uOn, N';', @nl,
  N'SET @x_rows = (SELECT [key]', (SELECT STRING_AGG(CAST(N', ' + QUOTENAME(id) AS nvarchar(max)), N'') WITHIN GROUP (ORDER BY ord) FROM @c), N' FROM #page ORDER BY [~n] FOR JSON PATH, INCLUDE_NULL_VALUES);', @nl,
  N'SET @x_cont = (SELECT ', (SELECT STRING_AGG(CAST(N'[~k' + CONVERT(nvarchar(12), n) + N'] AS ' + QUOTENAME(field) AS nvarchar(max)), N', ') WITHIN GROUP (ORDER BY n) FROM @k2),
  N', [key] FROM #page WHERE [~n] = @x_loaded FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES);', @nl,
  N'SELECT @x_matched = COUNT_BIG(*), @x_after = ', CASE WHEN @afterX IS NULL THEN N'COUNT_BIG(*)' ELSE N'COALESCE(SUM(CASE WHEN ' + @afterX + N' THEN 1 ELSE 0 END), 0)' END,
  -- Where a row is its run (the unique key is the run alone), the runs it names are its rows: counted, not hashed.
  N', @x_distinct = ', CASE WHEN @runX IS NULL THEN N'NULL' WHEN (SELECT COUNT(*) FROM OPENJSON(@unique)) = 1 AND JSON_VALUE(@unique, N'$[0]') = N'run' THEN N'COUNT_BIG(*)' ELSE N'COUNT_BIG(DISTINCT ' + @runX + N')' END, @nl, @from, @nl, N' WHERE ', @wholeOr1, N';', @nl,
  CASE WHEN @groupX IS NULL THEN N'' ELSE CONCAT(
  N'SET @x_groups = (SELECT k AS [key], COUNT_BIG(*) AS [count], SUM(CASE WHEN st = N''failed'' THEN 1 ELSE 0 END) AS failed,', @nl,
  N'                        MAX(CASE WHEN e IS NOT NULL AND rn = ne / 2 + 1 THEN e END) AS median', @nl,
  N'  FROM (SELECT k, st, e, ROW_NUMBER() OVER (PARTITION BY k ORDER BY CASE WHEN e IS NULL THEN 1 ELSE 0 END, e) AS rn, COUNT(e) OVER (PARTITION BY k) AS ne', @nl,
  N'          FROM (SELECT ', @groupX, N' AS k, ', @stN, N' AS st, ', COALESCE(@spanX, N'CAST(NULL AS bigint)'), N' AS e', @nl, @from, @nl,
  N'                 WHERE ', @wholeOr1, N') AS z) AS y', @nl,
  CASE WHEN @groupBy = N'day' THEN N' WHERE k IS NOT NULL' ELSE N'' END,
  N' GROUP BY k ORDER BY COUNT_BIG(*) DESC, k FOR JSON PATH, INCLUDE_NULL_VALUES);', @nl) END,
  -- The chart's days read only the rows inside its days on the zone's clock; the rest is the count less them, one row with no date.
  CASE WHEN @chart IS NULL THEN N'' ELSE CONCAT(
  N'SELECT CONVERT(nvarchar(10), z.dd, 23) AS d, z.st AS s, COUNT_BIG(*) AS n INTO #days', @nl,
  N'  FROM (SELECT CAST(', @atX, N' AT TIME ZONE @x_zone AS date) AS dd, ', @stN, N' AS st', @nl, @from, @nl,
  N'         WHERE ', @wholeOr1, N' AND ', @atX, N' >= @x_t0 AND ', @atX, N' < @x_t1) AS z', @nl,
  N' WHERE z.st IS NOT NULL AND z.dd BETWEEN @x_d0 AND @x_d1 GROUP BY z.dd, z.st;', @nl,
  N'SET @x_days = (SELECT d AS [date], s AS [state], n AS [count]', @nl,
  N'  FROM (SELECT d, s, n FROM #days UNION ALL SELECT NULL, NULL, @x_matched - (SELECT COALESCE(SUM(n), 0) FROM #days)) AS y', @nl,
  N' WHERE n > 0 ORDER BY CASE WHEN d IS NULL THEN 1 ELSE 0 END, s, d FOR JSON PATH, INCLUDE_NULL_VALUES);', @nl) END,
  CASE WHEN @sX IS NULL THEN N'' ELSE CONCAT(
  N'SELECT v, n, CASE WHEN LOWER(v) LIKE @x_s1 THEN 1 ELSE 0 END AS st INTO #sug', @nl,
  N'  FROM (SELECT ', @sX, N' AS v, COUNT_BIG(*) AS n', @nl, @from, @nl,
  N'         WHERE ', @wholeOr1, N' AND ', @sX, N' <> N'''' AND LOWER(', @sX, N') LIKE @x_s2 GROUP BY ', @sX, N') AS z;', @nl,
  N'SET @x_sv = (SELECT TOP (@x_smax) v AS value, n AS [count] FROM #sug ORDER BY st DESC, n DESC, v FOR JSON PATH);', @nl,
  N'SELECT @x_sstarts = COALESCE(SUM(CASE WHEN st = 1 THEN n END), 0), @x_shas = COALESCE(SUM(n), 0),', @nl,
  N'       @x_smore = CASE WHEN COUNT_BIG(*) > @x_smax THEN COUNT_BIG(*) - @x_smax ELSE 0 END FROM #sug;', @nl) END);

DECLARE @rows nvarchar(max), @cont nvarchar(max), @loaded bigint, @matched bigint, @afterN bigint, @distinct bigint, @groups nvarchar(max), @days nvarchar(max),
        @sv nvarchar(max), @sstarts bigint, @shas bigint, @smore bigint;
DECLARE @d1 date = CAST(@at AT TIME ZONE @tz AS date);
DECLARE @d0 date = CASE WHEN @chart IS NULL THEN @d1 ELSE DATEADD(DAY, 1 - @chart, @d1) END;
DECLARE @t0 datetimeoffset(7) = CAST(@d0 AS datetime2(7)) AT TIME ZONE @tz;
DECLARE @t1 datetimeoffset(7) = CAST(DATEADD(DAY, 1, @d1) AS datetime2(7)) AT TIME ZONE @tz;
DECLARE @smaxI int = COALESCE(TRY_CONVERT(int, @sMax), 0);
BEGIN TRY
EXEC sys.sp_executesql @x,
  N'@x_pj nvarchar(max), @x_zone nvarchar(128), @x_d0 date, @x_d1 date, @x_t0 datetimeoffset(7), @x_t1 datetimeoffset(7), @x_s1 nvarchar(max), @x_s2 nvarchar(max), @x_smax int,
    @x_rows nvarchar(max) OUTPUT, @x_cont nvarchar(max) OUTPUT, @x_loaded bigint OUTPUT, @x_matched bigint OUTPUT, @x_after bigint OUTPUT,
    @x_distinct bigint OUTPUT, @x_groups nvarchar(max) OUTPUT, @x_days nvarchar(max) OUTPUT, @x_sv nvarchar(max) OUTPUT,
    @x_sstarts bigint OUTPUT, @x_shas bigint OUTPUT, @x_smore bigint OUTPUT',
  @x_pj = @pj, @x_zone = @tz, @x_d0 = @d0, @x_d1 = @d1, @x_t0 = @t0, @x_t1 = @t1, @x_s1 = @s1, @x_s2 = @s2, @x_smax = @smaxI,
  @x_rows = @rows OUTPUT, @x_cont = @cont OUTPUT, @x_loaded = @loaded OUTPUT, @x_matched = @matched OUTPUT, @x_after = @afterN OUTPUT,
  @x_distinct = @distinct OUTPUT, @x_groups = @groups OUTPUT, @x_days = @days OUTPUT, @x_sv = @sv OUTPUT,
  @x_sstarts = @sstarts OUTPUT, @x_shas = @shas OUTPUT, @x_smore = @smore OUTPUT;
END TRY
BEGIN CATCH
  SELECT CONCAT(N'{"status":"FAILED","number":', ERROR_NUMBER(), N',"message":"', STRING_ESCAPE(ERROR_MESSAGE(), 'json'), N'"}') AS value;
  RETURN;
END CATCH;

-- The answer: where the page starts in the population, and a continuation only where rows remain after it.
DECLARE @start bigint = @matched - @afterN;
DECLARE @body nvarchar(max) = CONCAT(CAST(N'{"grain":"' AS nvarchar(max)), @grain, N'","at":"', @iso, N'","rows":', COALESCE(@rows, N'[]'),
  N',"matched":', @matched, N',"start":', @start, N',"loaded":', @loaded, N',"distinct":', COALESCE(CONVERT(nvarchar(20), @distinct), N'null'),
  N',"continuation":', CASE WHEN @start + @loaded < @matched THEN @cont ELSE N'null' END,
  CASE WHEN @groupX IS NULL THEN N'' ELSE N',"groups":' + COALESCE(@groups, N'[]') END,
  CASE WHEN @chart IS NULL THEN N'' ELSE N',"days":' + COALESCE(@days, N'[]') END,
  CASE WHEN @sX IS NULL THEN N'' ELSE CONCAT(N',"suggest":{"field":"', STRING_ESCAPE(@sField, 'json'), N'","text":"', STRING_ESCAPE(@sText, 'json'), N'","values":', COALESCE(@sv, N'[]'),
                                             N',"starts":', @sstarts, N',"has":', @shas, N',"more":', @smore, N'}') END,
  N',"statement":{"text":"', STRING_ESCAPE(@shown, 'json'), N'","parameters":', @pj, N'}}');
SELECT CONCAT(CAST(N'{"status":"OK","body":' AS nvarchar(max)), @body, N'}') AS value;
