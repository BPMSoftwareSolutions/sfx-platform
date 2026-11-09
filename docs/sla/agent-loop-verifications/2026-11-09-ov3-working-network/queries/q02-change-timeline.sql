-- Q02 Engineering-change timeline for the OV3 controller and the typed-loop packets.
-- Database: estate copy sidefx-v76-broken (contains every row of v75 plus later rows).
-- Rows 1..885 exist in v75; rows > 885 were recorded after the v75 backup.
-- after_digest is SHA-256 of the UTF-8 module text (verified in Q04).
-- Read-only.
SET NOCOUNT ON;
SELECT engineering_change_pk,
       changed_at,
       change_kind,
       disposition,
       object_type,
       object_name,
       capability_id,
       LOWER(CONVERT(varchar(64), before_digest, 2)) AS before_digest,
       LOWER(CONVERT(varchar(64), after_digest, 2)) AS after_digest,
       CASE WHEN engineering_change_pk <= 885 THEN 'in-v75' ELSE 'after-v75' END AS snapshot,
       LEFT(note, 400) AS note
FROM model.engineering_change
WHERE object_name = N'analysis.objective_agent_step'
   OR object_name LIKE N'analysis.objective[_]%'
   OR object_name LIKE N'analysis.read[_]objective[_]%'
   OR capability_id = N'request-capability-from-objective-v3'
ORDER BY engineering_change_pk;
