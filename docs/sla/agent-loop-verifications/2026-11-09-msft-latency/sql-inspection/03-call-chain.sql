-- Database: sfx-identity. After the one-time infrastructure installation/backfill.
-- Maintained implementation: tools/run-inspection/README.md.
-- The original evidence is preserved as 03-call-chain.snapshot.sql.
EXEC evidence.inspect_run_call_chain
 @run_id = '036ff7e4-b3f0-0745-6d72-3e992b40c243';
