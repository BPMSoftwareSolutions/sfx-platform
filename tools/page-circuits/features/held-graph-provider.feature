@capability:held-graph-provider
Feature: Prepare the provider that runs a declaration held outside the estate
  As an engineer
  I want the provider's four estate changes written from one reviewed source
  So that what the estate binds is exactly what I tested.

  The provider is handed a declaration and the bindings it names. The runtime kernel compiles it and runs it, and the provider says what came back.
  It opens no database, file or connection, and takes no credential. A declaration can reach only the kernel's in-memory provider. Any other provider it names stops the run.
  It holds no code of its own. Each instruction calls something the runtime kernel already has.
  Handed nothing, it runs nothing and says so.
  It says which scenarios ran and how many steps they took. The testimony of every step stays out of the answer.
  A change is offered only when the one before it has its receipt: the library, then the port, then the identity, then the binding.
  Preparing writes nothing.

  Background:
    Given the input held-graph-provider-request.v1
      | field            | type         | what it is                                                        | schema                                                |
      | dependencyDigest | string       | The definition digest from the library's receipt, or nothing yet. | {"type":"string","pattern":"^([0-9a-f]{64})?$"}       |
      | providerDigest   | string       | The digest from the identity's receipt, or nothing yet.           | {"type":"string","pattern":"^([0-9a-f]{64})?$"}       |
      | replaces         | string, null | The identity it replaces. Nothing for the first one.              | {"type":["string","null"],"pattern":"^[0-9a-f]{64}$"} |
    When I prepare the provider
    Then it ends at one of its outcomes in held-graph-provider-result.v1
      | outcome  | classification | what it means                                               | decided by                    |
      | PREPARED | success        | I have every change I can make now.                         | prepared.status is "PREPARED" |
      | REFUSED  | failure        | A receipt is missing before this one. No change is offered. | prepared.status is "REFUSED"  |
    And it calls its providers
      | step     | provider                             | kind     | takes                                      | spec                                 | what it is asked for                  |
      | prepared | sda-authority-transformation-port.v1 | platform | dependencyDigest, providerDigest, replaces | sda-authority-transformation-port.v1 | Write the changes the receipts allow. |

  @scenario:first @providers:sda-authority-transformation-port.v1
  Scenario: Start with the library and the port
    Given no receipt yet
    When I prepare the provider
    Then I have its library, its port and the proposal to review
    And no identity and no binding are offered

    Examples: the fixtures that prove it
      | fixture              |
      | Nothing declared yet |

  @scenario:identity @providers:sda-authority-transformation-port.v1
  Scenario: Name the provider once its library is declared
    Given the library's receipt
    When I prepare it again
    Then its identity names that exact library

    Examples: the fixtures that prove it
      | fixture                 |
      | The library is declared |

  @scenario:binding @providers:sda-authority-transformation-port.v1
  Scenario: Bind the port once the provider is declared
    Given both receipts
    When I prepare it again
    Then the port is bound to that exact provider

    Examples: the fixtures that prove it
      | fixture           |
      | Both are declared |

  @scenario:out-of-order @providers:sda-authority-transformation-port.v1
  Scenario: Be refused out of order
    Given the identity's receipt without the library's
    When I prepare it
    Then no change is offered

    Examples: the fixtures that prove it
      | fixture                     |
      | An identity with no library |

    #@rule prepared.pid = "sfx-held-graph-run"
    #@rule prepared.port = "sfx-held-graph-run-port.v1"
    #@rule prepared.opid = "run_held_graph"
    #@rule prepared.classification = "observation"
    #@rule prepared.description = "Compile a declaration handed to it with the runtime kernel, run it with the bindings it was handed, and say what came back"
    #@rule prepared.promise = "The declaration runs exactly as it was held, and reaches nothing but the kernel's in-memory provider"
    #@rule prepared.source = {package:"scenario-kernel",version:"the runtime kernel that runs it",compiler:"scenario_kernel.adapters.semantic_execution_graph_compilation_provider",executor:"scenario_kernel.adapters.semantic_execution_graph_execution_provider",reaches:["sda-semantic-value-graph-provider.v1"]}
    #@rule prepared.reach = [{"providerProfileId":"sda-semantic-value-graph-provider.v1","language":"python","module":"scenario_kernel.adapters.semantic_execution_graph_mechanic_provider","export":"create_mechanic_provider","factory":true}]
    #@rule prepared.params = [{name:"run",source:"input",path:"request.run"},{name:"bindings",source:"input",path:"request.bindings"},{name:"state",source:"input",path:"state"}]
    #@rule prepared.result = {from:"value"}
    #@rule prepared.module = [{bind:"builtins",invocation:"import_module",arguments:[literalOf("builtins")]},{bind:"compiler",invocation:"import_module",arguments:[literalOf(source.compiler)]},{bind:"executor",invocation:"import_module",arguments:[literalOf(source.executor)]},{bind:"operator",invocation:"import_module",arguments:[literalOf("operator")]},{bind:"itertools",invocation:"import_module",arguments:[literalOf("itertools")]},{bind:"functools",invocation:"import_module",arguments:[literalOf("functools")]}]
    #@rule prepared.table = {op:"array",items:[{op:"array",items:[literalOf("overlayBindings"),fromOf("scope","bindings")]},{op:"array",items:[literalOf("providers"),literalOf(reach)]}]}
    #@rule prepared.says = map([{name:"answered",at:"answered"},{name:"digest",at:"plans.0.canonicalGraphDigest"},{name:"disposition",at:"ran.0.disposition"},{name:"variant",at:"ran.0.outcomeVariant"},{name:"outcome",at:"ran.0.outcome"},{name:"path",at:"ran.0.observedPathDigest"},{name:"scenarios",at:"scenarios"},{name:"steps",at:"steps"},{name:"state",at:"state"}],s,{op:"array",items:[literalOf(s.name),fromOf("scope",s.at)]})
    #@rule prepared.only = {op:"array",items:[fromOf("scope","run")]}
    #@rule prepared.methods = [{bind:"asked",invocation:"builtins.filter",arguments:[literalOf(null),only]},{bind:"compile",invocation:"functools.partial",arguments:[fromOf("scope","compiler.compile_semantic_execution_graph"),literalOf({})]},{bind:"compiled",invocation:"builtins.map",arguments:[fromOf("scope","compile"),fromOf("scope","asked")]},{bind:"plans",invocation:"builtins.list",arguments:[fromOf("scope","compiled")]},{bind:"allowed",invocation:"builtins.dict",arguments:[table]},{bind:"execute",invocation:"functools.partial",arguments:[fromOf("scope","executor.execute_semantic_execution_graph"),fromOf("scope","allowed")]},{bind:"executed",invocation:"builtins.map",arguments:[fromOf("scope","execute"),fromOf("scope","plans")]},{bind:"ran",invocation:"builtins.list",arguments:[fromOf("scope","executed")]},{bind:"answered",invocation:"builtins.bool",arguments:[fromOf("scope","ran")]}]
    #@rule prepared.visits = [{bind:"testimony",invocation:"operator.itemgetter",arguments:[literalOf("cellTestimony")]},{bind:"testified",invocation:"builtins.map",arguments:[fromOf("scope","testimony"),fromOf("scope","ran")]},{bind:"joined",invocation:"itertools.chain.from_iterable",arguments:[fromOf("scope","testified")]},{bind:"cells",invocation:"builtins.list",arguments:[fromOf("scope","joined")]},{bind:"steps",invocation:"builtins.len",arguments:[fromOf("scope","cells")]},{bind:"altitude",invocation:"operator.itemgetter",arguments:[literalOf("cellAltitude")]},{bind:"altitudes",invocation:"builtins.map",arguments:[fromOf("scope","altitude"),fromOf("scope","cells")]},{bind:"scenario",invocation:"builtins.getattr",arguments:[literalOf("scenario"),literalOf("__eq__")]},{bind:"chosen",invocation:"builtins.map",arguments:[fromOf("scope","scenario"),fromOf("scope","altitudes")]},{bind:"visited",invocation:"itertools.compress",arguments:[fromOf("scope","cells"),fromOf("scope","chosen")]},{bind:"scenarios",invocation:"builtins.list",arguments:[fromOf("scope","visited")]},{bind:"value",invocation:"builtins.dict",arguments:[{op:"array",items:says}]}]
    #@rule prepared.program = flat-map([module,methods,visits],part,part)
    #@rule prepared.operationEntry = {operationId:opid,parameters:params,result:result,program:program}
    #@rule prepared.profile = {providerProfileId:pid,language:"python",providerModule:"importlib",providerExport:"import_module",effectClassification:classification,operations:[operationEntry]}
    #@rule prepared.ports = [{id:port,op:opid,provider:pid}]
    #@rule prepared.entries = [{port:port,language:"python",entry:profile}]
    #@rule prepared.levels = [{id:"dependency",inputs:{kind:"library",source:source}},{id:"mechanic",inputs:{ports:ports}},{id:"entries",inputs:{entries:entries}},{id:"identity",inputs:{name:description,kind:"library"}},{id:"role",inputs:{kind:"library"}},{id:"registry",inputs:{entries:entries,ports:ports}},{id:"ports",inputs:{ports:ports,credential:null,settings:{reaches:source.reaches}}},{id:"slots",inputs:{circuits:["invoke-capability-from-mongodb"]}}]
    #@rule prepared.ref = concat("sidefx:dependencies/",pid)
    #@rule prepared.proof = "sidefx:capabilities/invoke-capability-from-mongodb"
    #@rule prepared.dpin = concat("sha256:",dependencyDigest)
    #@rule prepared.ppin = concat("sha256:",providerDigest)
    #@rule prepared.profilePin = concat("sha256:",sha256(json-stringify([profile])))
    #@rule prepared.dependency = {dependencyId:pid,meaning:description,objectGraphClosure:"object-graph.v1",source:source,runtimes:{python:{package:"importlib",export:"import_module",modules:["builtins","operator","itertools","functools",source.compiler,source.executor]}},operations:[{operationId:opid,meaning:description,parameters:params,result:result,programs:{python:program}}]}
    #@rule prepared.mechanic = {projectionTarget:"python",status:"DECLARED",implementationRef:ref,authority:{mode:"capability",name:port,userStory:{actor:"an engineer",intent:description,outcome:promise}}}
    #@rule prepared.details = {profileType:"sda-provider-profile.v2",profileId:pid,providerId:pid,mechanicIds:[port],implementationRef:ref,effectClassification:classification,determinism:"testimony-governed",conformanceRefs:[proof],physicalPrimitiveProfiles:[],sourceAuthorityDigest:dpin,profileDigest:profilePin}
    #@rule prepared.identity = {providerId:pid,name:description,declarationProfile:"sda-platform-capability-catalog.v1",effectClassification:classification,profile:details,dependency:{objectKind:"DEPENDENCY",namespace:"sidefx:dependencies",id:pid,definitionDigest:dpin,operationId:opid},providerProfiles:[profile],capabilities:[{capabilityId:port,kind:"graph-profile",projectionTarget:"python",status:"DECLARED",implementationRef:concat(ref,"#operations/",opid,"/programs/python"),conformanceRef:proof}]}
    #@rule prepared.bindingEntry = {providerProfileId:pid,language:"python",module:"importlib",export:"import_module",effectClassification:classification,operations:[operationEntry],sourceProviderDefinitionDigest:ppin}
    #@rule prepared.overlay = {mechanicId:port,providerProfileId:pid,providerProfileDigest:profilePin,implementationRef:ref}
    #@rule prepared.depKind = "model-declare-semantic-object"
    #@rule prepared.portKind = "model-declare-platform-capability"
    #@rule prepared.idKind = "model-declare-provider-identity"
    #@rule prepared.bindKind = "model-declare-port-provider-binding"
    #@rule prepared.identityChange = {provider_id:pid,catalog_json:identity,expected_digest:replaces}
    #@rule prepared.changes = [{kind:depKind,fields:{object_kind:"DEPENDENCY",namespace_id:"sidefx:dependencies",declared_id:pid,semantics_json:dependency}},{kind:portKind,fields:{capability_id:port,semantics_json:mechanic}},{kind:idKind,fields:identityChange},{kind:bindKind,fields:{namespace_id:"sidefx:capability:run-declared-graph",port_id:"run-declared-graph-execute",provider_entry_json:bindingEntry,overlay_binding_json:overlay}}]
    #@rule prepared.payloads = map(changes,c,json-stringify(merge({contractId:concat(c.kind,"-change.v1")},c.fields,{verificationCapabilityId:"read-harness-authoring-state",preflight:{input:{changeKind:c.kind,includeDefinitions:true},expected:{disposition:"terminated"}},route:{resolvedDisposition:"terminated"}})))
    #@rule prepared.declared = equals(length(dependencyDigest),64)
    #@rule prepared.published = equals(length(providerDigest),64)
    #@rule prepared.canBind = and(declared,published)
    #@rule prepared.ready = or(declared,equals(providerDigest,""))
    #@rule prepared.proposal = {providerId:pid,isNew:true,levels:levels,previous:null,action:"review",reviewed:null}
    #@rule prepared = {contractId:"held-graph-provider-result.v1",status:if(ready,"PREPARED","REFUSED"),providerId:pid,port:port,classification:classification,reaches:source.reaches,dependency:if(ready,payloads.0,null),mechanic:if(ready,payloads.1,null),identity:if(declared,payloads.2,null),binding:if(canBind,payloads.3,null),library:if(declared,dpin,null),provider:if(canBind,ppin,null),profileDigest:profilePin,proposal:if(ready,proposal,null)}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","providerId","port","classification","reaches","dependency","mechanic","identity","binding","profileDigest","proposal","library","provider"],"properties":{"contractId":{"const":"held-graph-provider-result.v1"},"status":{"enum":["PREPARED","REFUSED"]},"providerId":{"type":"string"},"port":{"type":"string"},"classification":{"enum":["effect","observation"]},"reaches":{"type":"array","items":{"type":"string"},"description":"Every provider a declaration can reach through it."},"dependency":{"type":["string","null"]},"mechanic":{"type":["string","null"]},"identity":{"type":["string","null"]},"binding":{"type":["string","null"]},"profileDigest":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"},"proposal":{"type":["object","null"]},"library":{"type":["string","null"],"description":"The library the identity names."},"provider":{"type":["string","null"],"description":"The provider the binding names."}}}
    #@case {"label":"Nothing declared yet","given":{"dependencyDigest":"","providerDigest":"","replaces":null},"answers":{},"outcome":"PREPARED","check":{"status":"PREPARED","providerId":"sfx-held-graph-run","port":"sfx-held-graph-run-port.v1","classification":"observation","reaches":["sda-semantic-value-graph-provider.v1"],"identity":null,"binding":null,"library":null,"provider":null,"profileDigest":"sha256:a78cd9b79f25c0d43cce06f96240ae2e4cd8cf4a5bc4a6cca2ac66470e665f09"}}
    #@case {"label":"The library is declared","given":{"dependencyDigest":"1111111111111111111111111111111111111111111111111111111111111111","providerDigest":"","replaces":null},"answers":{},"outcome":"PREPARED","check":{"status":"PREPARED","binding":null,"library":"sha256:1111111111111111111111111111111111111111111111111111111111111111","provider":null}}
    #@case {"label":"Both are declared","given":{"dependencyDigest":"1111111111111111111111111111111111111111111111111111111111111111","providerDigest":"2222222222222222222222222222222222222222222222222222222222222222","replaces":null},"answers":{},"outcome":"PREPARED","check":{"status":"PREPARED","library":"sha256:1111111111111111111111111111111111111111111111111111111111111111","provider":"sha256:2222222222222222222222222222222222222222222222222222222222222222"}}
    #@case {"label":"An identity with no library","given":{"dependencyDigest":"","providerDigest":"2222222222222222222222222222222222222222222222222222222222222222","replaces":null},"answers":{},"outcome":"REFUSED","check":{"status":"REFUSED","dependency":null,"mechanic":null,"identity":null,"binding":null,"proposal":null}}
