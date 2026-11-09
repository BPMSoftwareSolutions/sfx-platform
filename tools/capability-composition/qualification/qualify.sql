-- Qualification of the capability-composition procedures. Run in an estate COPY (never the live estate) after
-- installing procedures/01..09. It writes nothing: every case calls a composition procedure with @emit=0 and
-- compares the outcome with its expectation. One result row per case; verdict PASS or FAIL.
SET NOCOUNT ON;
DECLARE @cases TABLE(n int IDENTITY(1,1) PRIMARY KEY,name nvarchar(80),proc_name sysname,request nvarchar(max),path nvarchar(400),expected nvarchar(400));
DECLARE @feature nvarchar(max)=N'{"intent":"Report the number of items in an integer list","outcome":"count-integer-items.v1 with status COUNTED and the item count","inquiries":["How many integers are in this list?","Count the items in these numbers.","What is the length of this integer array?"],"given":"an integer list","when":"the items are counted","then":"the count"}';
DECLARE @contracts nvarchar(max)=N'{"input":{"schema":{"type":"object","additionalProperties":false,"required":["items"],"properties":{"items":{"type":"array","items":{"type":"integer"}}}}},"output":{"schema":{"type":"object","required":["contractId","status"],"properties":{"contractId":{"const":"count-integer-items.v1"},"status":{"enum":["COUNTED","REFUSED"]},"count":{"type":"integer"}}}},"variants":[{"variantId":"COUNTED","classification":"success"},{"variantId":"REFUSED","classification":"failure"}]}';
DECLARE @logic nvarchar(max)=N'CREATE OR ALTER PROCEDURE analysis.count_integer_items'+NCHAR(10)+N' @input nvarchar(max),@estate_model_pk bigint'+NCHAR(10)+N'WITH EXECUTE AS OWNER'+NCHAR(10)+N'AS'+NCHAR(10)+N'BEGIN'+NCHAR(10)
 +N' SET NOCOUNT ON;'+NCHAR(10)+N' SELECT (SELECT N''count-integer-items.v1'' AS contractId,N''COUNTED'' AS status,(SELECT COUNT(*) FROM OPENJSON(@input,''$.items'')) AS [count] FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;'+NCHAR(10)+N'END;';
DECLARE @proof nvarchar(max)=N'{"cases":[{"name":"three","input":{"items":[4,5,6]},"expectPath":"$.count","expectEquals":3}]}';
DECLARE @fixtures nvarchar(max)=N'{"cases":[{"name":"s2-f1","input":{"x":[8,9,7,9],"y":[7,9,4,7]},"expectPath":"$.result","expectEquals":1},{"name":"s2-f2","input":{"x":[3,9,1,1,5,8],"y":[1,0,8,4,3,4]},"expectPath":"$.result","expectEquals":3},{"name":"s2-f3","input":{"x":[10,1],"y":[0,0]},"expectPath":"$.result","expectEquals":9},{"name":"s2-b1","input":{"x":[],"y":[]},"expectPath":"$.result","expectEquals":0},{"name":"s2-b2","input":{"x":[4],"y":[1]},"expectPath":"$.result","expectEquals":0}]}';
DECLARE @base nvarchar(max)=N'{"capabilityId":"count-integer-items","feature":'+@feature+N',"contracts":'+@contracts+N',"mechanic":{"source":"'+STRING_ESCAPE(@logic,'json')+N'"},"proof":'+@proof+N'}';
INSERT @cases(name,proc_name,request,path,expected) VALUES
 (N'decompose source',N'analysis.capability_composition_decompose',N'{"capabilityId":"csharp-widest-vertical-path"}',N'$.status',N'DECOMPOSED'),
 (N'decompose scaffold conformance',N'analysis.capability_composition_decompose',N'{"capabilityId":"csharp-widest-vertical-path"}',N'$.scaffold.conformant',N'true'),
 (N'clone composes',N'analysis.capability_composition_clone',N'{"sourceCapabilityId":"csharp-widest-vertical-path","targetCapabilityId":"csharp-widest-vertical-path-composed","proof":'+@fixtures+N'}',N'$.status',N'COMPOSED'),
 (N'clone feature fidelity',N'analysis.capability_composition_clone',N'{"sourceCapabilityId":"csharp-widest-vertical-path","targetCapabilityId":"csharp-widest-vertical-path-composed","proof":'+@fixtures+N'}',N'$.clone.fidelity[0].verdict',N'EQUIVALENT'),
 (N'clone contracts fidelity',N'analysis.capability_composition_clone',N'{"sourceCapabilityId":"csharp-widest-vertical-path","targetCapabilityId":"csharp-widest-vertical-path-composed","proof":'+@fixtures+N'}',N'$.clone.fidelity[1].verdict',N'EQUIVALENT'),
 (N'clone scenario fidelity',N'analysis.capability_composition_clone',N'{"sourceCapabilityId":"csharp-widest-vertical-path","targetCapabilityId":"csharp-widest-vertical-path-composed","proof":'+@fixtures+N'}',N'$.clone.fidelity[2].verdict',N'EQUIVALENT'),
 (N'clone binding fidelity',N'analysis.capability_composition_clone',N'{"sourceCapabilityId":"csharp-widest-vertical-path","targetCapabilityId":"csharp-widest-vertical-path-composed","proof":'+@fixtures+N'}',N'$.clone.fidelity[3].verdict',N'EQUIVALENT'),
 (N'clone document fidelity',N'analysis.capability_composition_clone',N'{"sourceCapabilityId":"csharp-widest-vertical-path","targetCapabilityId":"csharp-widest-vertical-path-composed","proof":'+@fixtures+N'}',N'$.clone.fidelity[4].verdict',N'EQUIVALENT'),
 (N'clone renamed procedure',N'analysis.capability_composition_clone',N'{"sourceCapabilityId":"csharp-widest-vertical-path","targetCapabilityId":"csharp-widest-vertical-path-composed","proof":'+@fixtures+N'}',N'$.procedure.name',N'analysis.compute_csharp_widest_vertical_path_composed'),
 (N'clone of an unretained source refuses',N'analysis.capability_composition_clone',N'{"sourceCapabilityId":"no-such-capability","targetCapabilityId":"no-such-capability-copy","proof":'+@fixtures+N'}',N'$.diagnostics[0].code',N'DECOMPOSE_SOURCE_DSL_NOT_RETAINED'),
 (N'scaffold composes',N'analysis.capability_composition_scaffold',N'{"capabilityId":"count-integer-items","feature":'+@feature+N',"contracts":'+@contracts+N',"sampleInput":{"items":[4,5,6]}}',N'$.status',N'COMPOSED'),
 (N'scaffold mechanic origin',N'analysis.capability_composition_scaffold',N'{"capabilityId":"count-integer-items","feature":'+@feature+N',"contracts":'+@contracts+N',"sampleInput":{"items":[4,5,6]}}',N'$.procedure.origin',N'scaffold'),
 (N'scaffold proof is the outcome envelope',N'analysis.capability_composition_scaffold',N'{"capabilityId":"count-integer-items","feature":'+@feature+N',"contracts":'+@contracts+N',"sampleInput":{"items":[4,5,6]}}',N'$.proof.expectEquals',N'count-integer-items.v1'),
 (N'customized mechanic composes',N'analysis.capability_composition_assemble',@base,N'$.status',N'COMPOSED'),
 (N'customized candidate compiles',N'analysis.capability_composition_assemble',@base,N'$.compile.status',N'COMPILED'),
 (N'fault: mechanic returns another contract',N'analysis.capability_composition_assemble',REPLACE(@base,N'N''count-integer-items.v1''',N'N''count-items.v1'''),N'$.diagnostics[0].code',N'MECHANIC_OUTCOME_CONTRACT_NOT_RETURNED'),
 (N'fault: proof input off contract',N'analysis.capability_composition_assemble',REPLACE(@base,N'"input":{"items":[4,5,6]}',N'"input":{"values":[1]}'),N'$.diagnostics[0].altitude',N'proof'),
 (N'fault: variants without discriminator',N'analysis.capability_composition_assemble',REPLACE(@base,N'"enum":["COUNTED","REFUSED"]',N'"enum":["DONE"]'),N'$.diagnostics[0].code',N'CONTRACTS_VARIANT_DISCRIMINATOR_MISSING'),
 (N'fault: two inquiries',N'analysis.capability_composition_assemble',REPLACE(@base,N'"Count the items in these numbers.",',N''),N'$.diagnostics[0].code',N'FEATURE_INQUIRIES_INVALID'),
 (N'fault: open input contract',N'analysis.capability_composition_assemble',REPLACE(@base,N'"additionalProperties":false,"required":["items"]',N'"required":["items"]'),N'$.diagnostics[0].code',N'CONTRACTS_INPUT_NOT_CLOSED'),
 (N'fault: capability id',N'analysis.capability_composition_assemble',REPLACE(@base,N'"capabilityId":"count-integer-items"',N'"capabilityId":"Count_Items"'),N'$.diagnostics[0].code',N'FEATURE_CAPABILITY_ID_INVALID'),
 (N'draft refuses an uncomposed candidate',N'analysis.capability_composition_draft',N'{"ownerPrincipalId":"565de6d4-ebcd-408b-9359-04d21dc62183","candidate":{"contractId":"capability-candidate.v1","status":"REFUSED"},"preflight":{}}',N'$.diagnostics[0].code',N'DRAFT_CANDIDATE_NOT_COMPOSED');
DECLARE @out TABLE(n int PRIMARY KEY,name nvarchar(80),expected nvarchar(400),actual nvarchar(400),verdict nvarchar(10));
DECLARE @n int=(SELECT MIN(n) FROM @cases),@p sysname,@req nvarchar(max),@res nvarchar(max),@path nvarchar(400);
WHILE @n IS NOT NULL
BEGIN
 SELECT @p=proc_name,@req=request,@path=path FROM @cases WHERE n=@n;
 SET @res=NULL;
 BEGIN TRY
  EXEC @p @input=@req,@estate_model_pk=NULL,@result=@res OUTPUT,@emit=0;
 END TRY
 BEGIN CATCH
  SET @res=(SELECT N'THROWN' AS status,ERROR_MESSAGE() AS message FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 END CATCH
 INSERT @out(n,name,expected,actual,verdict)
 SELECT c.n,c.name,c.expected,JSON_VALUE(@res,c.path),CASE WHEN JSON_VALUE(@res,c.path)=c.expected COLLATE Latin1_General_100_BIN2 THEN N'PASS' ELSE N'FAIL' END
 FROM @cases c WHERE c.n=@n;
 SET @n=(SELECT MIN(n) FROM @cases WHERE n>@n);
END
SELECT n,name,expected,actual,verdict FROM @out ORDER BY n;
SELECT COUNT(*) AS cases,SUM(CASE WHEN verdict=N'PASS' THEN 1 ELSE 0 END) AS passed FROM @out;
