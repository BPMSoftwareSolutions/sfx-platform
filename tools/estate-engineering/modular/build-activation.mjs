// Offline packet generation only. Native estate writers execute when the owner
// runs the generated SQL. No database connection or product runtime dependency.
export function activationPacket(c) {
  const {read,hash,lit,feature,header,begin,end,loadCompiled,moduleChecks,retain,saveCheckpoint,loadCheckpoint,write,profileDecl,roleCheck}=c;
  const snapshots=['deterministic','model'].map(kind=>{
    const s=JSON.parse(read('evidence/'+kind+'-scenario.json')).rows[0];
    const a=JSON.parse(read('evidence/'+kind+'-authority.json')).rows[0];
    return {s,a,body:JSON.parse(s.body).semantics,authority:JSON.parse(a.body).semantics.authority};
  });
  const preserved=snapshots.map(x=>({id:x.s.declared_id,scenario_digest:x.s.definition_digest,authority_digest:x.a.definition_digest}));
  let fullFeature=feature;
  for(const x of snapshots){
    const t=x.body.tags,step=x.body.scenario.steps;
    fullFeature+='\n  '+['capability','scenario','input','input-contract','event','event-authority','outcome','outcome-contract'].map(k=>'@'+k+':'+t[k][0]).join(' ')+'\n';
    fullFeature+='  @outcome-terminal @case:'+x.s.declared_id+'-preserved-contract\n';
    fullFeature+='  Scenario: '+x.body.scenario.name+'\n    Given '+step[0].text+'\n';
    fullFeature+='      """json\n      {"contractId":"objective-summary-route.v1","result":{}}\n      """\n';
    fullFeature+='    When '+step[1].text+'\n    Then '+step[2].text+'\n';
    fullFeature+='      | operation | path | equals |\n      | '+x.authority.operations.at(-1).operationId+' | $.status | RETURNED |\n';
  }
  const fullHash=hash(fullFeature);
  write('06a-reconcile-activation.sql','Retain a complete activation composition',header('06a — Preserve selected scenarios and retain the complete activation candidate')+begin+loadCompiled+moduleChecks()+
    '\nDECLARE @preservedScenarios nvarchar(max)='+lit(JSON.stringify(preserved))+';\n'+
    'DECLARE @activationFeature nvarchar(max)='+lit(fullFeature)+';\nDECLARE @activationFeatureHex varchar(64)=\''+fullHash+"';\n"+
    read('templates/reconcile.sql')+retain('activationFeature','0x'+fullHash)+retain('activation')+saveCheckpoint('activation','activation')+end+
    "\nSELECT N'ACTIVATION_COMPOSITION_RETAINED' status,N'sha256:'+@assembledDigest document_digest,N'06b-bind-activation.sql' next_script;\n",
    'complete activation composition; preserves prior candidate and selected members');
  const load=loadCheckpoint('activation','activation')+
    "\nIF ISNULL(JSON_VALUE(@activation,'$.contractId'),N'')<>N'objective-loop-activation-composition.v1' OR ISNULL(JSON_VALUE(@activation,'$.status'),N'')<>N'PREPARED'\n"+
    " OR ISNULL(JSON_VALUE(@activation,'$.baseCompiledDigest'),N'')<>@compiledRef COLLATE Latin1_General_100_BIN2\n"+
    " OR ISNULL(JSON_VALUE(@activation,'$.contributionDslDigest'),N'')<>N'sha256:'+@dslHex\n"+
    " OR ISNULL(JSON_VALUE(@activation,'$.featureDigest'),N'')<>N'sha256:"+fullHash+"'\n"+
    " THROW 51000,N'LOOP_ACTIVATION_CANDIDATE_LINEAGE_MISMATCH',1;\n"+
    "DECLARE @baseDocument varchar(64)=@expectedDocument;\n"+
    "SET @compiled=@activation;\nSET @expectedDocument=SUBSTRING(JSON_VALUE(@activation,'$.documentDigest'),8,64);\n"+
    "IF @expectedDocument IS NULL OR @expectedDocument<>LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),JSON_QUERY(@activation,'$.document') COLLATE Latin1_General_100_BIN2_UTF8))),2))\n"+
    " THROW 51000,N'LOOP_ACTIVATION_DOCUMENT_DIGEST_MISMATCH',1;\n"+
    "SET @featureHex='"+fullHash+"';\nSET @candidate=@candidate+N'.activation.1';\n";
  const guard=read('templates/activation-guard.sql');
  const bind=read('templates/roles.sql')
    .replace("ISNULL(JSON_VALUE(@priorRole,'$.workflowRevision'),N'')<>N'sha256:'+@expectedDocument",
      "ISNULL(JSON_VALUE(@priorRole,'$.workflowRevision'),N'') NOT IN(N'sha256:'+@expectedDocument,N'sha256:'+@baseDocument)")
    .replace('IF @priorRole IS NULL EXEC','IF @priorRole IS NULL OR JSON_VALUE(@priorRole,\'$.workflowRevision\')<>N\'sha256:\'+@expectedDocument EXEC');
  write('06b-bind-activation.sql','Bind the reconciled revision without repeating model work',header('06b — Forward binding revision for the retained activation candidate')+begin+loadCompiled+load+moduleChecks()+guard+bind+roleCheck+profileDecl+
    "\nDECLARE @priorProfile nvarchar(max);\nSELECT @priorProfile=JSON_QUERY(definition_json,'$.semantics') FROM analysis.v_selected_semantic_definition\n"+
    " WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND namespace_id=N'sidefx:objective-control' AND declared_id=@candidate COLLATE Latin1_General_100_BIN2;\n"+
    "IF @priorProfile IS NOT NULL AND analysis.objective_loop_canonical_json_v1(@priorProfile,0) COLLATE Latin1_General_100_BIN2<>analysis.objective_loop_canonical_json_v1(@profile,0) COLLATE Latin1_General_100_BIN2\n"+
    " THROW 51000,N'LOOP_ACTIVATION_PROFILE_CONFLICT',1;\n"+
    "IF @priorProfile IS NULL EXEC model.declare_semantic_object @object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE',@namespace_id=N'sidefx:objective-control',@declared_id=@candidate,@semantics_json=@profile;\n"+
    "IF NOT EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE'\n"+
    " AND namespace_id=N'sidefx:objective-control' AND declared_id=@candidate COLLATE Latin1_General_100_BIN2\n"+
    " AND analysis.objective_loop_canonical_json_v1(JSON_QUERY(definition_json,'$.semantics'),0) COLLATE Latin1_General_100_BIN2=analysis.objective_loop_canonical_json_v1(@profile,0) COLLATE Latin1_General_100_BIN2)\n"+
    " THROW 51000,N'LOOP_ACTIVATION_PROFILE_READBACK_MISSING',1;\n"+end+
    "\nSELECT N'ACTIVATION_BINDINGS_COMMITTED' status,N'sha256:'+@expectedDocument workflow_digest,N'06-activate-workflow.sql' next_script;\n",
    'rebind inference roles and new control-profile revision to complete composition');
  return {load,guard,fullHash};
}
