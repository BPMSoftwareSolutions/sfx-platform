CREATE TABLE analysis.objective_loop_state_reference_v1(
 session_id uniqueidentifier NOT NULL,
 state_key nvarchar(120) COLLATE Latin1_General_100_BIN2 NOT NULL,
 content_digest binary(32) NOT NULL,
 CONSTRAINT PK_objective_loop_state_reference_v1 PRIMARY KEY CLUSTERED(session_id,state_key)
);
