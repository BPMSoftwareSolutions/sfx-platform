SET NOCOUNT ON;
SET XACT_ABORT OFF;
DECLARE @estate bit = CASE WHEN JSON_VALUE(@input, '$.database') = N'estate' THEN 1 ELSE 0 END;
DECLARE @outer int = @@TRANCOUNT;
DECLARE @maxRows int = 5000, @budget bigint = 1000000;
DECLARE @batches TABLE (i int NOT NULL PRIMARY KEY, b nvarchar(max) NOT NULL);
INSERT @batches (i, b) SELECT CONVERT(int, [key]), [value] FROM OPENJSON(@input, '$.batches') WHERE [type] = 1;
DECLARE @was TABLE (name nvarchar(300) COLLATE Latin1_General_100_BIN2 NOT NULL PRIMARY KEY, type varchar(2) NOT NULL, digest binary(32) NULL, cols int NULL, modified datetime NOT NULL);
DECLARE @now TABLE (name nvarchar(300) COLLATE Latin1_General_100_BIN2 NOT NULL PRIMARY KEY, type varchar(2) NOT NULL, digest binary(32) NULL, cols int NULL, modified datetime NOT NULL);
DECLARE @changed TABLE (name nvarchar(300) COLLATE Latin1_General_100_BIN2 NOT NULL PRIMARY KEY, type varchar(2) NOT NULL, verb varchar(20) NOT NULL, before binary(32) NULL, after binary(32) NULL);
DECLARE @shape TABLE (ordinal int NOT NULL, name nvarchar(128) NULL, type nvarchar(256) NULL, error_number int NULL);
DECLARE @msgs TABLE (n int IDENTITY(1,1) NOT NULL PRIMARY KEY, severity varchar(5) NOT NULL, number int NULL, line int NULL, text nvarchar(4000) NOT NULL);
DECLARE @out TABLE (i int NOT NULL PRIMARY KEY, status varchar(9) NOT NULL, messages nvarchar(max) NOT NULL, results nvarchar(max) NOT NULL, changes nvarchar(max) NOT NULL);
DECLARE @i int = -1, @b nvarchar(max), @ok bit, @rc int, @count int, @kept int, @rows nvarchar(max), @results nvarchar(max), @cols nvarchar(max), @ins nvarchar(max), @conv nvarchar(max), @names nvarchar(max), @dyn nvarchar(max), @derr int, @change uniqueidentifier;
CREATE TABLE #sfx_sink (x int NULL);
CREATE TABLE #sfx_changed (name nvarchar(300) NOT NULL, type varchar(2) NOT NULL, before binary(32) NULL, after binary(32) NULL);
INSERT @was (name, type, digest, cols, modified)
SELECT s.name + N'.' + o.name, RTRIM(o.type),
    CASE WHEN o.type = 'U' THEN HASHBYTES('SHA2_256', CONVERT(varbinary(max), CONVERT(varchar(max), (SELECT STRING_AGG(CONVERT(nvarchar(max), c.name COLLATE Latin1_General_100_BIN2 + N':' + ty.name COLLATE Latin1_General_100_BIN2 + N':' + CONVERT(nvarchar(10), c.max_length) + N':' + CONVERT(nvarchar(1), c.is_nullable) + N';'), N'') WITHIN GROUP (ORDER BY c.column_id)
            FROM sys.columns c JOIN sys.types ty ON ty.user_type_id = c.user_type_id WHERE c.object_id = o.object_id) COLLATE Latin1_General_100_BIN2_UTF8)))
        ELSE HASHBYTES('SHA2_256', CAST(m.definition COLLATE Latin1_General_100_CI_AS_SC_UTF8 AS varchar(max))) END,
    CASE WHEN o.type = 'U' THEN (SELECT COUNT(*) FROM sys.columns c WHERE c.object_id = o.object_id) END,
    o.modify_date
FROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id LEFT JOIN sys.sql_modules m ON m.object_id = o.object_id
WHERE o.is_ms_shipped = 0 AND o.type IN ('P','FN','IF','TF','V','TR','U');
WHILE 1 = 1
BEGIN
    SET @b = NULL;
    SELECT TOP (1) @i = i, @b = b FROM @batches WHERE i > @i ORDER BY i;
    IF @b IS NULL BREAK;
    DELETE @msgs; DELETE @shape; DELETE @changed;
    SELECT @ok = 1, @rc = 0, @count = NULL, @kept = NULL, @rows = NULL, @results = N'[]', @cols = NULL, @ins = NULL, @conv = NULL, @names = NULL, @derr = NULL, @change = NULL;
    BEGIN TRY
        INSERT @shape (ordinal, name, type, error_number)
        SELECT column_ordinal, name, system_type_name, error_number FROM sys.dm_exec_describe_first_result_set(@b, NULL, 0);
    END TRY
    BEGIN CATCH
        SET @derr = ERROR_NUMBER();
    END CATCH;
    IF @derr IS NULL AND EXISTS (SELECT 1 FROM @shape WHERE error_number IS NOT NULL OR type IS NULL) SET @derr = 1;
    IF @derr IS NULL AND EXISTS (SELECT 1 FROM @shape)
        SELECT @cols = STRING_AGG(CONVERT(nvarchar(max), k.c + N' ' + CASE WHEN k.t IN (N'timestamp', N'rowversion') THEN N'binary(8)' WHEN k.t = N'xml' THEN N'xml' WHEN k.t = N'image' THEN N'varbinary(max)' WHEN k.t IN (N'char', N'varchar', N'text', N'nchar', N'nvarchar', N'ntext') THEN N'nvarchar(max)' ELSE s.type END + N' NULL'), N', ') WITHIN GROUP (ORDER BY s.ordinal),
            @ins = STRING_AGG(CONVERT(nvarchar(max), k.c), N', ') WITHIN GROUP (ORDER BY s.ordinal),
            @conv = STRING_AGG(CONVERT(nvarchar(max), N'ISNULL(' + CASE
                WHEN k.t IN (N'int', N'smallint', N'tinyint', N'bit') THEN N'CONVERT(nvarchar(20), ' + k.c + N')'
                WHEN k.t IN (N'float', N'real') THEN N'CONVERT(nvarchar(40), CONVERT(float, ' + k.c + N'), 3)'
                WHEN k.t IN (N'datetime', N'smalldatetime') THEN N'N''"'' + CONVERT(nvarchar(40), ' + k.c + N', 121) + N''"'''
                WHEN k.t IN (N'binary', N'varbinary', N'image', N'timestamp', N'rowversion') THEN N'N''"'' + CONVERT(nvarchar(max), CONVERT(varbinary(max), ' + k.c + N'), 1) + N''"'''
                WHEN k.t IN (N'geography', N'geometry', N'hierarchyid') THEN N'N''"'' + STRING_ESCAPE(' + k.c + N'.ToString(), ''json'') + N''"'''
                ELSE N'N''"'' + STRING_ESCAPE(CONVERT(nvarchar(max), ' + k.c + N'), ''json'') + N''"''' END + N', N''null'')'), N' + N'','' + ') WITHIN GROUP (ORDER BY s.ordinal),
            @names = N'[' + STRING_AGG(CONVERT(nvarchar(max), N'"' + STRING_ESCAPE(LEFT(ISNULL(NULLIF(s.name, N''), N'(No column name)'), 128), 'json') + N'"'), N',') WITHIN GROUP (ORDER BY s.ordinal) + N']'
        FROM @shape s CROSS APPLY (SELECT N'c' + CONVERT(nvarchar(10), s.ordinal) AS c, LOWER(LEFT(s.type, CHARINDEX(N'(', s.type + N'(') - 1)) AS t) k;
    BEGIN TRY
        IF @outer = 0 BEGIN BEGIN TRANSACTION; END ELSE BEGIN SAVE TRANSACTION sfx_batch; END
        IF @cols IS NOT NULL
        BEGIN
            SET @dyn = N'CREATE TABLE #sfx_rows (sfx_rn int IDENTITY(1,1) NOT NULL PRIMARY KEY, ' + @cols + N');
INSERT INTO #sfx_rows (' + @ins + N') EXEC (@b);
SET @count = @@ROWCOUNT;
WITH x AS (SELECT sfx_rn, CONVERT(nvarchar(max), N''['') + ' + @conv + N' + N'']'' AS j FROM #sfx_rows),
y AS (SELECT sfx_rn, j, SUM(CONVERT(bigint, LEN(j)) + 1) OVER (ORDER BY sfx_rn ROWS UNBOUNDED PRECEDING) AS run FROM x)
SELECT @rows = STRING_AGG(CONVERT(nvarchar(max), j), N'','') WITHIN GROUP (ORDER BY sfx_rn), @kept = COUNT(*) FROM y WHERE sfx_rn <= @maxRows AND run <= @budget;
DROP TABLE #sfx_rows;';
            EXEC sp_executesql @dyn, N'@b nvarchar(max), @maxRows int, @budget bigint, @count int OUTPUT, @rows nvarchar(max) OUTPUT, @kept int OUTPUT',
                @b = @b, @maxRows = @maxRows, @budget = @budget, @count = @count OUTPUT, @rows = @rows OUTPUT, @kept = @kept OUTPUT;
            SET @results = N'[{"columns":' + @names + N',"rows":[' + ISNULL(@rows, N'') + N'],"truncated":' + CASE WHEN ISNULL(@kept, 0) < ISNULL(@count, 0) THEN N'true' ELSE N'false' END + N'}]';
            IF ISNULL(@kept, 0) < ISNULL(@count, 0)
                INSERT @msgs (severity, number, line, text) VALUES ('info', NULL, NULL, N'Showing the first ' + CONVERT(nvarchar(20), ISNULL(@kept, 0)) + N' of ' + CONVERT(nvarchar(20), @count) + N' rows.');
        END
        ELSE IF @derr IS NOT NULL
        BEGIN
            DELETE #sfx_sink;
            INSERT INTO #sfx_sink (x) EXEC (@b);
            INSERT @msgs (severity, number, line, text) VALUES ('info', NULL, NULL, N'Commands completed successfully.');
        END
        ELSE
        BEGIN
            EXEC (@b);
            SET @rc = @@ROWCOUNT;
            INSERT @msgs (severity, number, line, text) VALUES ('info', NULL, NULL, CASE WHEN @rc > 0 THEN N'(' + CONVERT(nvarchar(20), @rc) + CASE WHEN @rc = 1 THEN N' row affected)' ELSE N' rows affected)' END ELSE N'Commands completed successfully.' END);
        END
        IF @outer = 0 BEGIN WHILE @@TRANCOUNT > 0 COMMIT TRANSACTION; END
    END TRY
    BEGIN CATCH
        SET @ok = 0;
        INSERT @msgs (severity, number, line, text) VALUES ('error', ERROR_NUMBER(), NULLIF(ERROR_LINE(), 0),
            LEFT(N'Msg ' + CONVERT(nvarchar(10), ERROR_NUMBER()) + N', Level ' + CONVERT(nvarchar(10), ERROR_SEVERITY()) + N', State ' + CONVERT(nvarchar(10), ERROR_STATE())
                + N', Line ' + CONVERT(nvarchar(10), ERROR_LINE()) + NCHAR(10) + ISNULL(ERROR_MESSAGE(), N''), 4000));
        IF XACT_STATE() <> 0 AND (@outer = 0 OR XACT_STATE() = -1) BEGIN ROLLBACK TRANSACTION; END
        ELSE IF XACT_STATE() = 1 BEGIN ROLLBACK TRANSACTION sfx_batch; END
    END CATCH;
    DELETE @now;
    INSERT @now (name, type, digest, cols, modified)
    SELECT s.name + N'.' + o.name, RTRIM(o.type),
        CASE WHEN o.type = 'U' THEN HASHBYTES('SHA2_256', CONVERT(varbinary(max), CONVERT(varchar(max), (SELECT STRING_AGG(CONVERT(nvarchar(max), c.name COLLATE Latin1_General_100_BIN2 + N':' + ty.name COLLATE Latin1_General_100_BIN2 + N':' + CONVERT(nvarchar(10), c.max_length) + N':' + CONVERT(nvarchar(1), c.is_nullable) + N';'), N'') WITHIN GROUP (ORDER BY c.column_id)
            FROM sys.columns c JOIN sys.types ty ON ty.user_type_id = c.user_type_id WHERE c.object_id = o.object_id) COLLATE Latin1_General_100_BIN2_UTF8)))
            ELSE HASHBYTES('SHA2_256', CAST(m.definition COLLATE Latin1_General_100_CI_AS_SC_UTF8 AS varchar(max))) END,
        CASE WHEN o.type = 'U' THEN (SELECT COUNT(*) FROM sys.columns c WHERE c.object_id = o.object_id) END,
        o.modify_date
    FROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id LEFT JOIN sys.sql_modules m ON m.object_id = o.object_id
    WHERE o.is_ms_shipped = 0 AND o.type IN ('P','FN','IF','TF','V','TR','U');
    INSERT @changed (name, type, verb, before, after)
    SELECT COALESCE(n.name, w.name), COALESCE(n.type, w.type),
        CASE WHEN w.name IS NULL THEN 'created' WHEN n.name IS NULL THEN 'dropped' WHEN n.type = 'U' AND n.cols > w.cols THEN 'column-added' ELSE 'altered' END,
        w.digest, n.digest
    FROM @now n FULL JOIN @was w ON w.name = n.name
    WHERE w.name IS NULL OR n.name IS NULL OR n.modified <> w.modified OR ISNULL(n.digest, 0x) <> ISNULL(w.digest, 0x);
    IF @estate = 1 AND EXISTS (SELECT 1 FROM @changed)
    BEGIN
        SET @change = NEWID();
        BEGIN TRY
            DELETE #sfx_changed;
            INSERT #sfx_changed (name, type, before, after) SELECT name, type, before, after FROM @changed;
            EXEC sp_executesql N'INSERT model.engineering_change (change_id, change_kind, mode, disposition, source_digest, note, object_name, object_type, before_digest, after_digest, evidence_kind, changed_at)
SELECT @change, N''owner-sql'', ''commit'', ''APPLIED'', HASHBYTES(''SHA2_256'', CONVERT(varbinary(max), CONVERT(varchar(max), @b COLLATE Latin1_General_100_BIN2_UTF8))),
    N''Run from SQL in the API catalogue (execute-estate-sql).'', c.name,
    CASE c.type WHEN ''P'' THEN ''PROCEDURE'' WHEN ''V'' THEN ''VIEW'' WHEN ''TR'' THEN ''TRIGGER'' WHEN ''U'' THEN ''TABLE'' ELSE ''FUNCTION'' END,
    c.before, c.after, ''owner'', SYSUTCDATETIME()
FROM #sfx_changed c;', N'@change uniqueidentifier, @b nvarchar(max)', @change = @change, @b = @b;
        END TRY
        BEGIN CATCH
            SET @change = NULL;
            INSERT @msgs (severity, number, line, text) VALUES ('info', NULL, NULL, LEFT(N'Not kept in the estate''s record: ' + ISNULL(ERROR_MESSAGE(), N''), 4000));
        END CATCH;
    END
    INSERT @out (i, status, messages, results, changes)
    SELECT @i, CASE WHEN @ok = 1 THEN 'COMPLETED' ELSE 'FAILED' END,
        COALESCE((SELECT severity, number, line, text FROM @msgs ORDER BY n FOR JSON PATH, INCLUDE_NULL_VALUES), N'[]'),
        @results,
        COALESCE((SELECT c.name AS object, c.type, c.verb,
                CASE WHEN c.type = 'U' THEN NULL ELSE LOWER(CONVERT(varchar(64), c.before, 2)) END AS before,
                CASE WHEN c.type = 'U' THEN NULL ELSE LOWER(CONVERT(varchar(64), c.after, 2)) END AS after,
                LOWER(CONVERT(varchar(36), @change)) AS changeId
            FROM @changed c ORDER BY c.name FOR JSON PATH, INCLUDE_NULL_VALUES), N'[]');
    DELETE @was;
    INSERT @was (name, type, digest, cols, modified) SELECT name, type, digest, cols, modified FROM @now;
END
DROP TABLE #sfx_sink;
DROP TABLE #sfx_changed;
SELECT (SELECT CASE WHEN EXISTS (SELECT 1 FROM @out WHERE status = 'FAILED') THEN 'BATCH_FAILED' ELSE 'EXECUTED' END AS status,
    CONVERT(varchar(27), SYSUTCDATETIME(), 126) + 'Z' AS completedAt,
    JSON_QUERY(COALESCE((SELECT o.i AS [index], o.status, JSON_QUERY(o.messages) AS messages, JSON_QUERY(o.results) AS results, JSON_QUERY(o.changes) AS changes
        FROM @out o ORDER BY o.i FOR JSON PATH), N'[]')) AS batches
    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS value;
