-- F06: flights selected by exact declared capability receipts or direct operational steps.
-- No text-mention-only row is treated as a capability declaration.
SET NOCOUNT ON;
IF DB_NAME() <> N'sidefx' THROW 51000, 'INSPECTION_REQUIRES_SIDEFX', 1;
DECLARE @flights TABLE (flight_id nvarchar(64) COLLATE Latin1_General_100_BIN2 PRIMARY KEY);
INSERT INTO @flights (flight_id)
VALUES
    (N'03bd99de-939d-4d56-8683-ad66507fe881'),
    (N'050d7b3d-4cce-477e-a01d-2c9f6bae82aa'),
    (N'055503c5-d8cf-4727-befd-8f5a48195a08'),
    (N'1ca3a6bc-c657-44cd-b4a5-bf8929787c09'),
    (N'1cdce289-df55-4e92-bc57-b9fd4f61d29f'),
    (N'1d6389d3-8f06-492f-b193-2211a1c54110'),
    (N'27a4202c-90e1-4cd8-a567-d2ecd8275967'),
    (N'348172e0-3b3b-4e20-969f-8c4184eb2c70'),
    (N'36168ef6-b9c3-49ee-9dfa-4c94d7900f2b'),
    (N'36b15b8c-8162-4059-84b7-7cb6acac10c0'),
    (N'41b48150-11c7-4765-8b63-1b902c27b67f'),
    (N'51486af7-48e6-4df9-a648-f52ed9058af7'),
    (N'58eec4fc-83d2-47f3-81c5-8f98b37ada09'),
    (N'629367a8-62c9-4153-8270-17e2fe7633d5'),
    (N'7ee2db39-1d9f-4557-89b4-e8e97024735f'),
    (N'8aa834b7-e9cb-402c-bd97-fd7f083b4bc1'),
    (N'8de281ab-e6c1-4c76-bb3f-8b162ca7c399'),
    (N'96d25332-61a8-4703-94a5-2f2dc1407a47'),
    (N'991d330f-37d4-4b30-a850-b150a88ec641'),
    (N'9db5700b-2689-435d-a772-054ed6fc471b'),
    (N'a586db3d-129c-4e9f-b6cd-b9a02982b953'),
    (N'b0da862b-1893-480d-b5ab-8fcb126e4991'),
    (N'd6217fe0-663a-44b5-b1f2-fa050bbe4d2b'),
    (N'e088aea7-d10f-4bc8-a49c-8b6bbb39cef9'),
    (N'f1a384c3-35f8-48d1-b957-e6b80571b4a0');

-- F06.1: exact retained execution registrations, including revisions of a flight.
SELECT
    'F06.1' AS query_id,
    target.flight_id,
    artifact.content_artifact_pk,
    artifact.artifact_kind,
    artifact.registered_date,
    'sha256:' + LOWER(CONVERT(varchar(64), artifact.content_digest, 2)) AS content_digest,
    CASE WHEN HASHBYTES('SHA2_256', content.content_bytes) = artifact.content_digest
         THEN 'MATCH' ELSE 'MISMATCH' END AS byte_check,
    body.value AS execution_body
FROM model.content_artifact AS artifact
JOIN source.content_object AS content ON content.content_digest = artifact.content_digest
CROSS APPLY (SELECT CONVERT(nvarchar(max), CONVERT(varchar(max), content.content_bytes)
    COLLATE Latin1_General_100_BIN2_UTF8) AS value) AS body
JOIN @flights AS target
    ON target.flight_id = JSON_VALUE(body.value, '$.flightId') COLLATE Latin1_General_100_BIN2
WHERE artifact.artifact_kind LIKE N'flight-execution:%' AND ISJSON(body.value) = 1
ORDER BY target.flight_id, artifact.registered_date, artifact.content_artifact_pk;

-- F06.2: all step rows for the selected flights; body contains exact result and expectations.
SELECT
    'F06.2' AS query_id,
    target.flight_id,
    artifact.content_artifact_pk,
    artifact.artifact_kind,
    artifact.registered_date,
    'sha256:' + LOWER(CONVERT(varchar(64), artifact.content_digest, 2)) AS content_digest,
    CONVERT(nvarchar(max), CONVERT(varchar(max), content.content_bytes)
        COLLATE Latin1_General_100_BIN2_UTF8) AS step_body
FROM @flights AS target
JOIN model.content_artifact AS artifact
    ON artifact.artifact_kind LIKE N'flight-step:' + target.flight_id + N'#%'
JOIN source.content_object AS content ON content.content_digest = artifact.content_digest
ORDER BY target.flight_id, artifact.artifact_kind, artifact.content_artifact_pk;
