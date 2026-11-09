-- Exact activation of the retained, complete document. No DSL recompile and no
-- deletion of existing scenario members, histories, features or sources.
IF ISNULL(@installed,'')<>@expectedDocument
BEGIN
 DECLARE @activationDocument nvarchar(max)=JSON_QUERY(@compiled,'$.document');
 EXEC model.declare_capability_document @document=@activationDocument;
 EXEC model.set_capability_mcp_tooling N'sidefx:capabilities',@cap,1;
 DECLARE @routing nvarchar(max)=JSON_QUERY(@activationDocument,'$.routing'),@graph nvarchar(max)=JSON_QUERY(@activationDocument,'$.executionGraph');
 EXEC model.declare_capability_topology @capability_id=@cap,@routing=@routing,@execution_graph=@graph;
 EXEC model.carry_capability_transformations @capability_id=@cap,@document=@activationDocument;
 DECLARE @inquiries nvarchar(max)=(SELECT N'sidefx:capabilities' namespaceId,
 JSON_QUERY((SELECT @cap capabilityId,JSON_QUERY(@activationDocument,'$.inquiries') inquiries FOR JSON PATH)) entries FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 EXEC model.set_capability_inquiry_examples @document=@inquiries;
 EXEC model.derive_capability_technical_debt @capability_id=@cap,@quiet=1;
 DECLARE @activationFeatureText nvarchar(max);
 SELECT @activationFeatureText=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=CONVERT(binary(32),@featureHex,2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
 IF @activationFeatureText IS NULL THROW 51000,N'LOOP_ACTIVATION_FEATURE_BYTES_MISSING',1;
 EXEC model.declare_capability_feature @capability_id=@cap,@feature_text=@activationFeatureText;
 DECLARE @fv bigint=(SELECT TOP(1) fv.feature_version_pk FROM model.feature_version fv
 JOIN model.capability c ON c.capability_pk=fv.capability_pk JOIN model.identity_namespace ns ON ns.namespace_pk=c.namespace_pk AND ns.namespace_id=N'sidefx:capabilities'
 JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk=fv.semantic_object_definition_pk
 JOIN source.content_object co ON co.content_object_pk=d.canonical_content_pk
 WHERE c.capability_id=@cap COLLATE Latin1_General_100_BIN2
 AND JSON_VALUE(CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8),'$.semantics.content_digest')=@featureHex
 ORDER BY fv.feature_version_pk DESC);
 IF @fv IS NULL THROW 51000,N'LOOP_ACTIVATION_FEATURE_BINDING_MISSING',1;
 EXEC model.repoint_capability_feature @capability_id=@cap,@feature_version_pk=@fv;
END;
DECLARE @activationCheck nvarchar(max),@activationCheckInput nvarchar(max)=(SELECT @cap capabilityId FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
EXEC analysis.check_capability_feature_conformance @input=@activationCheckInput,@estate_model_pk=@estate,@result=@activationCheck OUTPUT,@emit=0;
IF ISNULL(JSON_VALUE(@activationCheck,'$.status'),N'')<>N'CONFORMANT'
BEGIN SELECT @activationCheck feature_conformance; THROW 51000,N'LOOP_ACTIVATION_INSTALLED_FEATURE_DRIFT',1; END;
