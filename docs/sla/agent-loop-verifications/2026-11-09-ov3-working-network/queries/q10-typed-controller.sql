-- Q10 Source of the typed-loop controller that replaced the working turn loop, for line citations.
-- Database: estate copy sidefx-v76-broken. Read-only.
SET NOCOUNT ON;
DECLARE @def nvarchar(max) = OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1'));
SELECT DB_NAME() AS database_name,
       LEN(@def) AS definition_chars,
       LOWER(CONVERT(varchar(64), HASHBYTES('SHA2_256', CONVERT(varbinary(max), @def)), 2)) AS definition_sha256_utf16le,
       @def AS definition_text;
