-- The statement checked once, in a throwaway LocalDB database: a stub of only the estate model tables it reads, with staging's
-- collations (the database's default SQL_Latin1_General_CP1_CI_AS, every model id column Latin1_General_100_BIN2). This only tests the
-- statement compiles and answers its contract. It never stands in for staging. Run from this folder:
--   sqlcmd -S "(localdb)\MSSQLLocalDB" -I -y 0 -i check-localdb.sql
-- It answers one JSON page per line, for the three pages it reads, and drops the database.
SET NOCOUNT ON;
IF DB_ID(N'estate_scenario_graphs_check') IS NOT NULL BEGIN ALTER DATABASE estate_scenario_graphs_check SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE estate_scenario_graphs_check; END;
CREATE DATABASE estate_scenario_graphs_check COLLATE SQL_Latin1_General_CP1_CI_AS;
GO
USE estate_scenario_graphs_check;
GO
CREATE SCHEMA source;
GO
CREATE SCHEMA model;
GO
CREATE TABLE source.current_model(singleton_id int PRIMARY KEY, estate_model_pk bigint NOT NULL);
CREATE TABLE model.identity_namespace(namespace_pk bigint PRIMARY KEY, namespace_id nvarchar(400) COLLATE Latin1_General_100_BIN2 NOT NULL);
CREATE TABLE model.capability(capability_pk bigint PRIMARY KEY, capability_id nvarchar(400) COLLATE Latin1_General_100_BIN2 NOT NULL, namespace_pk bigint NOT NULL);
CREATE TABLE model.capability_version(capability_version_pk bigint PRIMARY KEY, capability_pk bigint NOT NULL, definition_digest binary(32) NOT NULL);
CREATE TABLE model.estate_capability(estate_model_pk bigint NOT NULL, capability_pk bigint NOT NULL, capability_version_pk bigint NOT NULL, PRIMARY KEY(estate_model_pk, capability_pk));
CREATE TABLE model.scenario(scenario_pk bigint PRIMARY KEY, scenario_id nvarchar(400) COLLATE Latin1_General_100_BIN2 NOT NULL);
CREATE TABLE model.scenario_version(scenario_version_pk bigint PRIMARY KEY, scenario_pk bigint NOT NULL, definition_digest binary(32) NOT NULL);
CREATE TABLE model.capability_scenario(capability_version_pk bigint NOT NULL, scenario_pk bigint NOT NULL, scenario_version_pk bigint NOT NULL);
CREATE TABLE model.scenario_event(scenario_version_pk bigint NOT NULL, execution_authority_version_pk bigint NOT NULL, authority_reference_state nvarchar(40) COLLATE Latin1_General_100_BIN2 NOT NULL);
CREATE TABLE model.scenario_input(scenario_version_pk bigint NOT NULL, contract_reference_state nvarchar(40) COLLATE Latin1_General_100_BIN2 NOT NULL);
CREATE TABLE model.execution_operation(execution_operation_pk bigint PRIMARY KEY, execution_authority_version_pk bigint NOT NULL, ordinal int NOT NULL,
  operation_id nvarchar(400) COLLATE Latin1_General_100_BIN2 NOT NULL, operation_kind nvarchar(60) COLLATE Latin1_General_100_BIN2 NOT NULL);
CREATE TABLE model.port(port_pk bigint PRIMARY KEY, port_id nvarchar(400) COLLATE Latin1_General_100_BIN2 NOT NULL);
CREATE TABLE model.port_version(port_version_pk bigint PRIMARY KEY, port_pk bigint NOT NULL);
CREATE TABLE model.operation_port_invocation(execution_operation_pk bigint NOT NULL, port_version_pk bigint NOT NULL);
CREATE TABLE model.operation_scenario_invocation(execution_operation_pk bigint NOT NULL, target_scenario_version_pk bigint NOT NULL);
GO
INSERT source.current_model VALUES (1, 7);
INSERT model.identity_namespace VALUES (1, N'sidefx:capabilities'), (2, N'sidefx:platform-capabilities');
-- a-calls: every kind, read whole and in part, and a scenario it runs.
INSERT model.capability VALUES (1, N'a-calls', 1), (2, N'b-no-scenario', 2), (3, N'c-unresolved', 1), (4, N'd-older-model', 1);
INSERT model.capability_version VALUES (10, 1, HASHBYTES('SHA2_256', 'a')), (20, 2, HASHBYTES('SHA2_256', 'b')), (30, 3, HASHBYTES('SHA2_256', 'c')), (40, 4, HASHBYTES('SHA2_256', 'd'));
INSERT model.estate_capability VALUES (7, 1, 10), (7, 2, 20), (7, 3, 30), (6, 4, 40);
INSERT model.scenario VALUES (100, N'a-calls'), (101, N'a-calls-sub'), (300, N'c-unresolved');
INSERT model.scenario_version VALUES (1000, 100, HASHBYTES('SHA2_256', 'sa')), (1010, 101, HASHBYTES('SHA2_256', 'ssub')), (3000, 300, HASHBYTES('SHA2_256', 'sc'));
INSERT model.capability_scenario VALUES (10, 100, 1000), (10, 101, 1010), (30, 300, 3000);
INSERT model.scenario_event VALUES (1000, 5000, N'RESOLVED'), (1010, 5010, N'RESOLVED'), (3000, 5300, N'RESOLVED');
INSERT model.scenario_input VALUES (1000, N'RESOLVED'), (3000, N'UNRESOLVED');
INSERT model.execution_operation VALUES
  (1, 5000, 1, N'a-calls.bound', N'invoke-port'), (2, 5000, 2, N'a-calls.unbound', N'invoke-port'),
  (3, 5000, 3, N'a-calls.enters', N'invoke-scenario'), (4, 5000, 4, N'a-calls.enters-unread', N'invoke-scenario'),
  (5, 5000, 5, N'a-calls.each', N'for-each'), (6, 5000, 6, N'a-calls.project', N'project-state'),
  (7, 5010, 1, N'a-calls.sub-call', N'invoke-port'), (8, 5300, 1, N'c-unresolved.call', N'invoke-port');
INSERT model.port VALUES (1, N'a-calls-bound-port'), (2, N'a-calls-sub-port'), (3, N'c-unresolved-port');
INSERT model.port_version VALUES (11, 1), (12, 2), (13, 3);
INSERT model.operation_port_invocation VALUES (1, 11), (7, 12), (8, 13);
INSERT model.operation_scenario_invocation VALUES (3, 1010);
-- 200 more capabilities of one scenario and one call each, so the read pages three times.
DECLARE @i int = 1;
WHILE @i <= 200
BEGIN
  INSERT model.capability VALUES (1000 + @i, N'z-' + RIGHT(N'000' + CONVERT(nvarchar(4), @i), 3), 1);
  INSERT model.capability_version VALUES (10000 + @i, 1000 + @i, HASHBYTES('SHA2_256', CONVERT(varchar(4), @i)));
  INSERT model.estate_capability VALUES (7, 1000 + @i, 10000 + @i);
  INSERT model.scenario VALUES (2000 + @i, N'z-' + RIGHT(N'000' + CONVERT(nvarchar(4), @i), 3));
  INSERT model.scenario_version VALUES (20000 + @i, 2000 + @i, HASHBYTES('SHA2_256', 's' + CONVERT(varchar(4), @i)));
  INSERT model.capability_scenario VALUES (10000 + @i, 2000 + @i, 20000 + @i);
  INSERT model.scenario_event VALUES (20000 + @i, 50000 + @i, N'RESOLVED');
  INSERT model.execution_operation VALUES (100 + @i, 50000 + @i, 1, N'z.call', N'invoke-port');
  INSERT model.operation_port_invocation VALUES (100 + @i, 11);
  SET @i += 1;
END;
GO
DECLARE @input nvarchar(max) = N'{}';
:r statement.sql
GO
DECLARE @input nvarchar(max) = N'{"after":"z-097"}';
:r statement.sql
GO
DECLARE @input nvarchar(max) = N'{"after":"z-197"}';
:r statement.sql
GO
USE master;
ALTER DATABASE estate_scenario_graphs_check SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
DROP DATABASE estate_scenario_graphs_check;
GO
