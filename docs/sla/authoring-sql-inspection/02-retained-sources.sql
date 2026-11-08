/*
    Q02 — Retained source verification and inspection
    Database: sidefx

    Run this entire script. It reads persistent data and uses a table variable only.
    Change @digest below to inspect a different document in Q02.3.

    Results
      Q02.1   Report references       100 references; each should report MATCH
      Q02.2   Retained registrations  All registrations for the exact referenced bytes
      Q02.3   Selected document       One original UTF-8 document, selected by @digest

    Repeated digests are intentional: each report field keeps its own source reference.
    Only content-object digests belong here. Local-file, request and module-definition
    hashes have different contracts and must not be substituted into this manifest.
*/

SET NOCOUNT ON;

IF DB_NAME() <> N'sidefx'
BEGIN
    THROW 51000, 'INSPECTION_REQUIRES_SIDEFX', 1;
END;

-- Inspector setting: use any content_digest returned by Q02.1.
-- Default: the original workflow-start flight report.
DECLARE @digest varchar(71) =
    'sha256:fb6a6e8287a0b18d2f671608cd4e4ac313e8932d2b76947ce78ad160e133d25d';

-- Report identities are declared once; pointers below are relative to these JSON files.
DECLARE @contracts_report nvarchar(400) =
    N'docs/analysis/ov3-authoring-history-2026-11-07/creation-contracts.json';
DECLARE @history_report nvarchar(400) =
    N'docs/analysis/ov3-authoring-history-2026-11-07/evidence.json';
DECLARE @baseline_report nvarchar(400) =
    N'docs/sla/authoring-sli-baselines/2026-11-08.json';

DECLARE @refs TABLE
(
    report_file    nvarchar(400),
    report_pointer nvarchar(1000),
    digest         binary(32)
);

-- Pinned references, grouped by report. Each BEGIN/END block can be folded.

-- creation-contracts.json (11 references).
BEGIN
    INSERT INTO @refs (report_file, report_pointer, digest)
    SELECT @contracts_report, reference.report_pointer, reference.digest
    FROM
    (
        VALUES
        (
            N'/contracts/0/documentDigest',
            0x805050d0e0d666972b3305c9b192e886ff907cb541e4392f2b87b61537077122
        ),
        (
            N'/contracts/1/documentDigest',
            0x55ccc6fe391ea30301ab0dc1c04972139658a7631071f004bd52051c623d2a3f
        ),
        (
            N'/contracts/2/documentDigest',
            0x271e57192201a0030e9a73ed3e60e2adf1843d3fbd1429ed1f07fec487c65255
        ),
        (
            N'/contracts/3/documentDigest',
            0x87fdd47818cb5ffd23e3a705a00d561d9b07f0b310bd0a5f885fdac0b1d87f03
        ),
        (
            N'/contracts/4/documentDigest',
            0x257d028f9fe5bec09e1009f6abe0239db9b50ee5c2dead57231060bab9a51b87
        ),
        (
            N'/contracts/5/documentDigest',
            0xafaad11c348acfda726f0c5b31a4b40cbc895ee132a02a3551357292f266ff82
        ),
        (
            N'/contracts/6/documentDigest',
            0x00cee44345b8b6514b8775f0c006fa62f1677b86175cd6c6d6b026b00c030258
        ),
        (
            N'/draftFlightPlanner/documentDigest',
            0xd0e3f28b757b0c2c7eaa7398e52c0e503b199e09d3b196d23ddc434164835e20
        ),
        (
            N'/dslAdmission/authorityContentDigest',
            0x721bd89b7e131994839b36a884d82053e4c0049f4ec5e96c1a8aaa7783d99e04
        ),
        (
            N'/buildPrecedent/readback/promiseDigest',
            0x2eb768fcc6d9486500d791b2452e762c9cbf0fb5b23b8479aa77fe092f7af842
        ),
        (
            N'/buildPrecedent/readback/executionDigest',
            0x94b88ebe3ac87b58d8436d0f7fbac17d59da2bf67bd738a797af17c161f7311e
        )
    ) AS reference (report_pointer, digest);
END;

-- evidence.json (29 references).
BEGIN
    INSERT INTO @refs (report_file, report_pointer, digest)
    SELECT @history_report, reference.report_pointer, reference.digest
    FROM
    (
        VALUES
        (
            N'/ledger/projection/latestChanges/0/sourceDigest',
            0xf7daf1189eb59b6bdfface38d71f7d9771fc176e1e20bbf6cbd3f270fe579ee8
        ),
        (
            N'/ledger/projection/latestChanges/1/sourceDigest',
            0xada8654dc18ebe93bd1e1840076c8ac3d142f146b8110bb82dcb352df159eac5
        ),
        (
            N'/ledger/projection/latestChanges/2/sourceDigest',
            0x8b62256eea942c5b931c83b4582623eb965e419ed092c0eea3df8f9cb7a424fc
        ),
        (
            N'/ledger/projection/latestChanges/3/sourceDigest',
            0xf8754764d8f765071aaf0f7dcd79176fc195c64d393405878da0c0f59d1dc09c
        ),
        (
            N'/ledger/projection/latestChanges/4/sourceDigest',
            0xc101f13e07947346940f59a2be7d68ca8ac8df5e50dd677c8ef447ef3c3a2d8b
        ),
        (
            N'/ledger/projection/latestChanges/5/sourceDigest',
            0xe12e4fdd5e8d723924d634cee93057ae8b495fd8f3e6959672f4ac99ef575d1c
        ),
        (
            N'/ledger/projection/latestChanges/6/sourceDigest',
            0x3f5f2005394fb0c26a15fe375eb5618241881618c4b0084f85b826632f8be920
        ),
        (
            N'/ledger/projection/latestChanges/7/sourceDigest',
            0xe830124836e65433684ee896d590e0da3711bcf731efa8bec1905670de9e636d
        ),
        (
            N'/reports/workflow-start/projection/reportDigest',
            0xfb6a6e8287a0b18d2f671608cd4e4ac313e8932d2b76947ce78ad160e133d25d
        ),
        (
            N'/reports/procedure-promotion/projection/reportDigest',
            0x0ccd3ca98aed1ddfd1d081c7acdf641c73b6bff0ac15d6d299182ad31ca319b1
        ),
        (
            N'/reports/drafter-failure/projection/executionDigest',
            0x8a8e5d018af031be1c36b0f3f90734cf05d1c77dfa0095c390f7a71cdef4b909
        ),
        (
            N'/reports/drafter-failure/projection/reportDigest',
            0xc17cc752fadf90372691a82cc99f3b08e67c21f02c79b270bb222722b73f63d4
        ),
        (
            N'/historyJob/projection/batches/0/artifactRef',
            0xc1208daa4ce6b562106ee08f328515fb92fc1ea69909bbd78ebb6bcd09d7edfc
        ),
        (
            N'/historyJob/projection/batches/1/artifactRef',
            0x1d472e895fd112ca16a42c125bdc0accdb87654a3d9412036d78b353236b8c4d
        ),
        (
            N'/historyJob/projection/batches/2/artifactRef',
            0xe249af6ffbd57bfa06a7d637fbe3e999e70318acafb9e0fa4bd7c1b6f2e3db4f
        ),
        (
            N'/historyJob/projection/batches/3/artifactRef',
            0xa0db28b0d9c00451625edf024904ec4ef2e292b6b1d7712cc5926b3dc699af44
        ),
        (
            N'/historyJob/projection/batches/4/artifactRef',
            0x5f6edc0df279e1e594086c1dbe937d88ead7a8f68ad3bbce0207d478abe93d23
        ),
        (
            N'/historyJob/projection/batches/6/artifactRef',
            0xe291a20080a5e0a4c68c3c22e8581bbbf8df55bf96f1d7ef50b8ecc027f5a33d
        ),
        (
            N'/historyJob/projection/batches/7/artifactRef',
            0x286ec43b9e30b2d5556a5741e0ecb0f1ec7dc0bbaadbbd8cae4e6a9e609ff08b
        ),
        (
            N'/historyJob/projection/batches/8/artifactRef',
            0xae87288a07d9a64e6f401382c1dbe9162607c7cbf55cc70b9d72f17558367188
        ),
        (
            N'/historyJob/projection/batches/9/artifactRef',
            0xf27213360135bd8288245041ff828af1819563451ddf6a2f03576a332218e9bd
        ),
        (
            N'/historyJob/projection/batches/10/artifactRef',
            0x7576261ada892992896b0fcc2055ac4f7443f239b2301c0c6d0167e6a4dcfb41
        ),
        (
            N'/historyJob/projection/batches/11/artifactRef',
            0x3e85bf7e3b481fb399e2efa4b6217bdce81d74980e5ebbd265364cbdb43c7c61
        ),
        (
            N'/historyJob/projection/batches/12/artifactRef',
            0x5dd8122ba736a4711a9441e1046bff2d52ecdd9651cab7aabbffd41a4abe76fd
        ),
        (
            N'/historyJob/projection/batches/13/artifactRef',
            0xcc89b76ac9bf0aed4eec4ba4c495769edb7b257ae750ceba746808ce8bc73dc0
        ),
        (
            N'/historyJob/projection/batches/14/artifactRef',
            0xa776aa540530540bc16514bf4f91ae8fc2363a1966545c1e39958090dc02861d
        ),
        (
            N'/historyJob/projection/batches/15/artifactRef',
            0x09293ab9a63e690f0ed5175ffb1dd322f7b4e08fb6a1164d2e5d59aaffa259d3
        ),
        (
            N'/historyJob/projection/batches/18/artifactRef',
            0x18fac2432c1f039029851e117e2b1ef316f8753d4084da84c18758400486635d
        ),
        (
            N'/historyJob/projection/batches/19/artifactRef',
            0xf1a2e1ff6efdc7a39c67010641a1471e66c7b684979786657326c8877075cea9
        )
    ) AS reference (report_pointer, digest);
END;

-- 2026-11-08.json (60 references).
BEGIN
    INSERT INTO @refs (report_file, report_pointer, digest)
    SELECT @baseline_report, reference.report_pointer, reference.digest
    FROM
    (
        VALUES
        (
            N'/drafts/rows/0/contentDigest',
            0x0a239a3ed6e714a8c38ea6ef49a47b36f647aec701aa2dcb7c17d8c9e98a24c2
        ),
        (
            N'/drafts/rows/1/contentDigest',
            0xab80209a728442c6934b3d8b98d6def0f1b806c60529f77ed907408dc8fbb843
        ),
        (
            N'/drafts/rows/2/contentDigest',
            0x638ee244c0ba3b7d753475a3699bf8fcc6cc977a25946ede2de2fe5dfa07b825
        ),
        (
            N'/drafts/rows/3/contentDigest',
            0x91db2eefc33b395529b6849b9f0467b4655818789c8852e664fe35b55e6fa4ce
        ),
        (
            N'/drafts/rows/4/contentDigest',
            0xd3531151b673a7087318d0facf4836eb4c19c10fb8b0ef37d708eeb9aa5e2227
        ),
        (
            N'/drafts/rows/5/contentDigest',
            0x712f5b3000ca404b00036a6c3fccacdc27a5fd6ac0c58eaf60f4536f7038e24a
        ),
        (
            N'/drafts/rows/6/contentDigest',
            0xc9c4372e8af42d4727da4db65fe8425d5c264b1492a77d8d6264196c1a04dea8
        ),
        (
            N'/drafts/rows/7/contentDigest',
            0xf9f36f2ec19a9a04637287258a08b46196fece49ef42d2201d295441abadda4b
        ),
        (
            N'/drafts/rows/8/contentDigest',
            0x891f4fd52be2d3fbb9af1e79d28bb46b69d969e0c4f97c4185d5140cd945c3fa
        ),
        (
            N'/drafts/rows/9/contentDigest',
            0x692122e3cdba268d6e90c3c48daec96f759ab1b8cb3ec3bce82e2d34047390f9
        ),
        (
            N'/drafts/rows/10/contentDigest',
            0x858e58493533cc32501d5358007c0967a229d5821d8c0665630ab84325a33346
        ),
        (
            N'/drafts/rows/11/contentDigest',
            0x5f3c5abcc5c74f0962a2faab35438fe887b66a35c8fd23f17bac5eb1ab9a32ca
        ),
        (
            N'/drafts/rows/12/contentDigest',
            0x81f538448d9a66b302597834ed735ac8dedc714d2b42c9768327ef7fcf6abb5f
        ),
        (
            N'/drafts/rows/13/contentDigest',
            0x65778854f90cd1d8f4a5c506eeb9ba5eb5d23adca4786c37e5c025738ea6b689
        ),
        (
            N'/drafts/rows/14/contentDigest',
            0x85061eeae6adad1e1932c125786cc9907a29e5c21ac510defaa75711f564ad57
        ),
        (
            N'/drafts/rows/15/contentDigest',
            0xfb174613c0310c290f885d6a59b5a44ed758112e11e2eed917eef2649130ff94
        ),
        (
            N'/drafts/rows/16/contentDigest',
            0xaf55950f1d241b9c6e0abbafbe9ba0c6c5b58028b255a7d9d8dbf4efa5314f6c
        ),
        (
            N'/drafts/rows/17/contentDigest',
            0xb9a7976dd13a7057b52c040fa268c4fa2677d9eca23f2193b974a750d47170ed
        ),
        (
            N'/drafts/rows/18/contentDigest',
            0xfbd85a5fd7056a610e778f9e36c1853257b367f4e927653e54488b267569f01e
        ),
        (
            N'/drafts/rows/19/contentDigest',
            0xa0a2c9603a919fba0dc03e2e00b42b9b548095f2e4dbc692c414a8b3c5338265
        ),
        (
            N'/drafts/rows/20/contentDigest',
            0x430738b5ddb17884e859044dc970668443db24f6950087bbe86dca65f836d07b
        ),
        (
            N'/drafts/rows/21/contentDigest',
            0x05b0f3eb4aff83105d52f68b28615203ffdda26fbb0f2659ab53baf20a34bbb2
        ),
        (
            N'/drafts/rows/22/contentDigest',
            0x837459bd9281adc75d5d9be1cb4f38477c877286a3a47fc42a6246be7891ae4c
        ),
        (
            N'/drafts/rows/23/contentDigest',
            0xd330f6bd14c8ae998b1aeccf5fd725b0abb5a619b27fc22921882923af9b2307
        ),
        (
            N'/drafts/rows/24/contentDigest',
            0xd50ffde4c79a3e05d9a5e623e42b4a49c837c3bf4ff87b04ffa32eeace75ff19
        ),
        (
            N'/drafts/rows/25/contentDigest',
            0xcd21fab771760ca75975051a0b5494f6e3ed628e9032ce5f3ad4ff5c59226976
        ),
        (
            N'/drafts/rows/26/contentDigest',
            0x49a16420da14d3fbfcfbfabaf3bd2bc4ee210b254dd5e246800fc132305dc46c
        ),
        (
            N'/drafts/rows/27/contentDigest',
            0x6f3d3925aa7a38c540bac45bea0a83470a4eaf6b3ad7d7ed32cedbfee0432c22
        ),
        (
            N'/drafts/rows/28/contentDigest',
            0x884e8fc8900fdca2578aac703c54bec0ffc02a15a41d9e08daca3deb5f74c2bb
        ),
        (
            N'/drafts/rows/29/contentDigest',
            0x0da66dab14a186c60af0631b606e690ca9b8198a10c7619c7d9299165b310878
        ),
        (
            N'/drafts/rows/30/contentDigest',
            0x92b8dd9b34bacf78e6c394b921215fe9efb7583883f3b187a058342562e9fba7
        ),
        (
            N'/drafts/rows/31/contentDigest',
            0xadc8acaf5a233143ac2ce45fd8ced6e5c857adfa8935e780825bdf85a2846bb5
        ),
        (
            N'/drafts/rows/32/contentDigest',
            0x45f92fb057c40f37b34327f50c2df423796e8258f9f051c5fe2efd052d909b19
        ),
        (
            N'/drafts/rows/33/contentDigest',
            0x2042955b3c568ebc54a7bd2ebc5bd55348eda59d7eab66e443b078f496c1b555
        ),
        (
            N'/drafts/rows/34/contentDigest',
            0x7fcc42cc1b2e72f15344c9b74872079c4906d215a927d4589e6b2ad85a8471ac
        ),
        (
            N'/drafts/rows/35/contentDigest',
            0xf43933004d02c0122de9fd0dafa2cd8236398bd90a631090c4db54923abc32b7
        ),
        (
            N'/drafts/rows/36/contentDigest',
            0x82869ef5d8938ce5e197a5a09293cb534e47138796fee9c8a87078530bddf388
        ),
        (
            N'/drafts/rows/37/contentDigest',
            0x1e7c0e4e438226ddfbbc8493dddbabd6dd778148418d48e2c088a714ecdb6c55
        ),
        (
            N'/drafts/rows/38/contentDigest',
            0x62c92794bbbe06162fa9f9ecc4513001a28b7215df17b1d2cae1c0e687a2ea23
        ),
        (
            N'/drafts/rows/39/contentDigest',
            0x10487bee82dedb6262e56f8f77606a723c5fe25b8e6b191a18b702b104fa1ab9
        ),
        (
            N'/builds/rows/0/draftDigest',
            0x884e8fc8900fdca2578aac703c54bec0ffc02a15a41d9e08daca3deb5f74c2bb
        ),
        (
            N'/builds/rows/0/executionDigest',
            0xfb0b0fdffa748834c5e0afbca3addd086af9a5ec533513df198a8d91abd7168a
        ),
        (
            N'/builds/rows/0/reportDigest',
            0x2f973caceca02cf3928c2474bc5bff7a6b2bebfde3535ed91b11ae0b48ee7b7f
        ),
        (
            N'/builds/rows/1/draftDigest',
            0xf43933004d02c0122de9fd0dafa2cd8236398bd90a631090c4db54923abc32b7
        ),
        (
            N'/builds/rows/1/executionDigest',
            0x94b88ebe3ac87b58d8436d0f7fbac17d59da2bf67bd738a797af17c161f7311e
        ),
        (
            N'/builds/rows/1/reportDigest',
            0xaf3f43a60ad2ace81c347606572e0f59a4e9a161773b2c115bb08ece71beaa7a
        ),
        (
            N'/builds/rows/2/draftDigest',
            0xadc8acaf5a233143ac2ce45fd8ced6e5c857adfa8935e780825bdf85a2846bb5
        ),
        (
            N'/builds/rows/2/executionDigest',
            0x916590e4ccd55e53aa0c839c9f9f09012a165e3e9537524ed346ab0394faa0f5
        ),
        (
            N'/builds/rows/2/reportDigest',
            0x7eb51e0eea633b23c226d369b83b534d827796db415d4ded81c1b06c3d89de42
        ),
        (
            N'/builds/rows/3/draftDigest',
            0x2042955b3c568ebc54a7bd2ebc5bd55348eda59d7eab66e443b078f496c1b555
        ),
        (
            N'/builds/rows/3/executionDigest',
            0xc4ecb8bdafae54b0dcff5469fd77d29bbeb29de8dab2c9390b5cfb8974584e31
        ),
        (
            N'/builds/rows/3/reportDigest',
            0x3bc7c8963cc3c226748b5e61568f51d9f4088e697362cd357f99e35dfbc82ac1
        ),
        (
            N'/buildReports/0/executionDigest',
            0x94b88ebe3ac87b58d8436d0f7fbac17d59da2bf67bd738a797af17c161f7311e
        ),
        (
            N'/buildReports/0/reportDigest',
            0xaf3f43a60ad2ace81c347606572e0f59a4e9a161773b2c115bb08ece71beaa7a
        ),
        (
            N'/buildReports/1/executionDigest',
            0xc4ecb8bdafae54b0dcff5469fd77d29bbeb29de8dab2c9390b5cfb8974584e31
        ),
        (
            N'/buildReports/1/reportDigest',
            0x3bc7c8963cc3c226748b5e61568f51d9f4088e697362cd357f99e35dfbc82ac1
        ),
        (
            N'/buildReports/2/executionDigest',
            0xfb0b0fdffa748834c5e0afbca3addd086af9a5ec533513df198a8d91abd7168a
        ),
        (
            N'/buildReports/2/reportDigest',
            0x2f973caceca02cf3928c2474bc5bff7a6b2bebfde3535ed91b11ae0b48ee7b7f
        ),
        (
            N'/buildReports/3/executionDigest',
            0x916590e4ccd55e53aa0c839c9f9f09012a165e3e9537524ed346ab0394faa0f5
        ),
        (
            N'/buildReports/3/reportDigest',
            0x7eb51e0eea633b23c226d369b83b534d827796db415d4ded81c1b06c3d89de42
        )
    ) AS reference (report_pointer, digest);
END;

-- Q02.1 — Verify the content bytes and byte length for every report reference.
-- Expected: 100 rows, all MATCH. A missing source is distinct from a hash mismatch.
SELECT
    'Q02.1' AS query_id,
    reference.report_file,
    reference.report_pointer,
    'sha256:' + LOWER(CONVERT(varchar(64), reference.digest, 2)) AS content_digest,
    content.content_object_pk,
    content.byte_length,
    DATALENGTH(content.content_bytes) AS actual_bytes,
    CASE
        WHEN content.content_object_pk IS NULL THEN 'MISSING_SOURCE'
        WHEN HASHBYTES('SHA2_256', content.content_bytes) = reference.digest
             AND content.byte_length = DATALENGTH(content.content_bytes) THEN 'MATCH'
        ELSE 'MISMATCH'
    END AS comparison
FROM @refs AS reference
LEFT JOIN source.content_object AS content
    ON content.content_digest = reference.digest
ORDER BY reference.report_file, reference.report_pointer;

-- Q02.2 — Show every registration for the exact bytes; never substitute latest content.
-- Inspection initially returned 74 rows. Later registrations can change this count;
-- such a change does not alter the pinned content verified in Q02.1.
SELECT
    'Q02.2' AS query_id,
    'sha256:' + LOWER(CONVERT(varchar(64), artifact.content_digest, 2)) AS content_digest,
    artifact.content_artifact_pk,
    artifact.artifact_kind,
    artifact.registered_date
FROM model.content_artifact AS artifact
WHERE EXISTS
(
    SELECT 1
    FROM @refs AS reference
    WHERE reference.digest = artifact.content_digest
)
ORDER BY artifact.content_digest, artifact.content_artifact_pk;

-- Q02.3 — Read the document selected at the top of this script.
-- Expected: one row for a retained digest. No row means the source was not found.
-- Export full cells or increase SSMS display limits to avoid truncating the body.
SELECT
    'Q02.3' AS query_id,
    @digest AS content_digest,
    CONVERT(
        nvarchar(max),
        CONVERT(varchar(max), content_bytes) COLLATE Latin1_General_100_BIN2_UTF8
    ) AS body
FROM source.content_object
WHERE content_digest = CONVERT(binary(32), SUBSTRING(@digest, 8, 64), 2);
