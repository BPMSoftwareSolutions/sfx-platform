-- Q04 Identity of the working controller analysis.objective_agent_step.
-- Database: run against the live estate (sidefx), and against sidefx-v75-working.
-- definition_sha256_utf16le hashes OBJECT_DEFINITION exactly as SQL Server stores it.
-- definition_sha256_utf8 hashes the same text as UTF-8, the basis of
-- model.engineering_change.after_digest. A bacpac import drops the trailing newline,
-- so the forensic copy differs from live by exactly one character (see README).
-- Read-only.
SET NOCOUNT ON;
DECLARE @def nvarchar(max) = OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step'));
SELECT DB_NAME() AS database_name,
       o.modify_date,
       LEN(@def) AS definition_chars,
       LOWER(CONVERT(varchar(64), HASHBYTES('SHA2_256', CONVERT(varbinary(max), @def)), 2)) AS definition_sha256_utf16le,
       LOWER(CONVERT(varchar(64), HASHBYTES('SHA2_256',
             CONVERT(varbinary(max), CONVERT(varchar(max), @def COLLATE Latin1_General_100_BIN2_UTF8))), 2)) AS definition_sha256_utf8,
       (SELECT TOP (1) engineering_change_pk FROM model.engineering_change
         WHERE object_name = N'analysis.objective_agent_step'
           AND after_digest = HASHBYTES('SHA2_256', CONVERT(varbinary(max), CONVERT(varchar(max), @def COLLATE Latin1_General_100_BIN2_UTF8)))
         ORDER BY engineering_change_pk DESC) AS matching_engineering_change_pk,
       @def AS definition_text
FROM sys.objects o
WHERE o.object_id = OBJECT_ID(N'analysis.objective_agent_step');
