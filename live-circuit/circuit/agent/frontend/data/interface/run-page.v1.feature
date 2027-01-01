@capability:run-page.v1
Feature: Run an SEJ project in Project code
  As an engineer
  I want Run in the same place in every project
  So that I can give the circuit my input and see its response without running fixtures.

  Run opens the saved page entry in Live preview. Opening a project checks the manifest without starting the application. A built page can draw a view or ask for input to its bound estate capability. A transformed page links its current SEJ to the saved module boundaries and runs on the frontend kernel. Fixtures keep their own results.

  Background:
    Given the input page-run-request.v1
      | field   | type   | what it is                                                      | schema                                                                                 |
      | project | string | The project the engineer opened.                                | {"type":"string","pattern":"^[A-Za-z0-9-]{1,80}$","maxLength":80}                      |
      | runs    | string | What Run is pressed on.                                         | {"type":"string","enum":["built page","request","converted capability","linked page"]} |
      | circuit | string | The circuit it runs, by its name.                               | {"type":"string","minLength":1,"maxLength":200}                                        |
      | given   | object | The input the engineer entered; null where the page takes none. | {"type":["object","null"]}                                                             |
    When the engineer presses Run in Project code
    Then it ends at one of its outcomes in page-run.v1
      | outcome     | classification | what it means                                      | decided by                    |
      | SHOWN       | success        | Live preview shows the page and its outcome.       | ended.status is "SHOWN"       |
      | UNAVAILABLE | failure        | The page could not open and the engineer sees why. | ended.status is "UNAVAILABLE" |
    And it calls its providers
      | step    | provider                             | kind       | takes                          | spec                                 | what it is asked for                                                                                                                  |
      | open    | ide-js                               | module     | runs, circuit, given           | ide-js                               | Read the providers the circuit calls, the SEJ the project keeps, and what the entry, its bindings or the input lacks.                 |
      | ready   | sda-authority-transformation-port.v1 | module     | page-run-request.v1            | sda-authority-transformation-port.v1 | Decide whether anything is missing, and who can say that the project is still current.                                                |
      | compare | convert-estate-capabilities          | capability | request                        | convert-estate-capabilities          | Only when ready.asks is "the converter", read the estate's current SEJ for what the project keeps, so a change is named before a run. |
      | port    | estate-circuits                      | platform   | calls                          | /workspace/circuits                  | Only when ready.asks is "the estate", read each bound provider's current revision and contracts.                                      |
      | bound   | sda-authority-transformation-port.v1 | module     | page-run-request.v1            | sda-authority-transformation-port.v1 | Decide whether the run may start, and name what has changed when it may not.                                                          |
      | run     | run-scenario-circuit                 | platform   | runs, circuit, given, calls    | run-scenario-circuit                 | Only when bound.starts is "YES", run the circuit on the given input.                                                                  |
      | came    | sda-authority-transformation-port.v1 | module     | page-run-request.v1            | sda-authority-transformation-port.v1 | Decide the outcome the run reached, or why there is none.                                                                             |
      | display | invocation-join                      | module     | shows, classification, stopped | invocation-join                      | Show the page and the outcome beside the circuit, or what needs fixing.                                                               |
      | inspect | sej-editor                           | module     | shows                          | sej-editor                           | Only when display.opens is "the step it stopped at", show that step's definition and source lines.                                    |
      | ended   | sda-authority-transformation-port.v1 | module     | page-run-request.v1            | sda-authority-transformation-port.v1 | Say what this press of Run came to.                                                                                                   |

  @scenario:reopen-page @providers:ide-js
  Scenario: Open a saved page
    Given the project files match the saved build
    When the engineer opens the project
    Then Run is available before any fixtures run

  @scenario:preview-page @providers:run-scenario-circuit,invocation-join
  Scenario: See the running application
    Given the engineer has opened the saved build
    When the engineer presses Run
    Then Live preview shows the application drawn by its bound provider
    And Scenario run shows the outcome

    Examples: the fixtures that prove it
      | fixture            |
      | A heading is drawn |

  @scenario:watch-page @providers:run-scenario-circuit,invocation-join
  Scenario: Watch the circuit execute beside the application
    Given the saved page is ready to run
    When the engineer presses Run
    Then Circuit view lights the input and each call as the page runs
    And Scenario run names the current step and provider
    And the circuit lights the outcome when the kernel returns it

  @scenario:arrange-live @providers:ide-js,invocation-join
  Scenario: Watch the same run from the file and the circuit window
    Given Live preview and the project circuit are open
    When the engineer arranges the windows or selects a tab
    Then the chosen tab comes to the front
    And each other window group keeps its selected tab while I use Live preview
    And Circuit and Circuit view show the calls and outcome of the same run
    And the application keeps its input and result without a new provider call
    And a different circuit shows no activity from that run

  @scenario:watch-interactions @providers:ide-js,invocation-join
  Scenario: Watch the live circuit while using a transformed page
    Given the saved page links match the transformed SEJ
    When I press Run and interact with Live preview
    Then Live circuit lights the operations I reach and counts repeated calls
    And the observation shows the last callback and its result
    And Stop returns me to Assembly

  @scenario:watch-assembly @providers:ide-js,invocation-join
  Scenario: Watch all the integrated circuits while using the page
    Given the transformed page is running in Live preview
    When I select Integrated circuits
    Then I see every scenario and its declared calls
    And the active circuit lights up as I use the page
    And I can open a circuit and return to Integrated circuits without restarting the page
    And Active circuit follows the next interaction

  @scenario:inspect-live @providers:ide-js,invocation-join,sej-editor
  Scenario: Inspect an operation without stopping Live preview
    Given a circuit is open in Live circuit
    When I select a part or an operation count
    Then I see its SEJ JSON and can open Original source where the revision proves the lines
    And an observed operation shows its callback, result and reached steps
    And my selection stays in place while I use the application
    And I can select a reached step to read its SEJ JSON and open Project source
    And Project source identifies the whole callback when the step has no separate line range

  @scenario:step-live @providers:ide-js,invocation-join
  Scenario: Step through recent hits in a circuit
    Given I am inspecting an observed operation
    When I choose Previous hit or Next hit
    Then I see the adjacent recorded hit in this circuit
    And Latest hit catches up with the running application
    And Active circuit resumes following the application without replaying any input

  @scenario:build-page-files @providers:ide-js,run-scenario-circuit,estate-circuits
  Scenario: Build a new page from declarations
    Given I have a new user interface project
    When I choose Build from files and supply the feature, binding and fixtures
    Then Build checks the estate declaration and assembles the covered circuit only when every fixture holds

  @scenario:ask-input @providers:run-scenario-circuit
  Scenario: Enter the inputs the project declares
    Given the project binds an estate capability
    When I press Run
    Then Live preview shows its input fields, the provider and the request
    And the circuit waits for me to submit

  @scenario:show-result @providers:run-scenario-circuit,invocation-join,estate-circuits
  Scenario: Read a result from the provider
    Given the request and binding match the published declaration
    When I submit the form
    Then Circuit view follows the call to the bound provider
    And Live preview shows the declared fields of the outcome the circuit reached
    And I can submit again without running fixtures

    Examples: the fixtures that prove it
      | fixture                                       |
      | The capability asked for is found             |
      | The capability asked for is not in the estate |

  @scenario:clear-result @providers:run-scenario-circuit,invocation-join
  Scenario: Clear an old result
    Given I changed a field
    When I submit the form and the provider cannot confirm the answer
    Then Live preview shows the failure and lets me try again
    And the previous result is gone

  @scenario:stale-binding @providers:ide-js,estate-circuits
  Scenario: Decline a changed provider
    Given the estate provider has changed since the project was assembled
    When I submit the form
    Then Live preview explains that the binding needs review and starts no run

  @scenario:run-converted @providers:ide-js,convert-estate-capabilities,run-scenario-circuit
  Scenario: Run a converted capability through the kernel
    Given my project keeps a converted capability and the estate still has the same SEJ
    When I enter its input and press Run on the kernel
    Then the kernel runs that capability by name
    And I see its run, the outcome it reached and its answer

    Examples: the fixtures that prove it
      | fixture                          |
      | The declared identities are read |

  @scenario:converted-moved-on @providers:ide-js,convert-estate-capabilities
  Scenario: Start no run when the estate has moved on
    Given the estate's SEJ differs from my project's, for the capability or one it calls
    When I press Run on the kernel
    Then the page names each capability that changed
    And it starts no run

  @scenario:build-beside-estate @providers:ide-js
  Scenario: Build the project's own page beside converted capabilities
    Given my project keeps converted estate capabilities
    When I press Build in the project toolbar
    Then Build opens to author the project's own feature, circuit and page
    And Estate capabilities returns me to the converted circuits and the local debugger
    And each face keeps its open files while the other is in front

  @scenario:reopen-beside-estate @providers:ide-js
  Scenario: Reopen a converted project that keeps a page
    Given my converted project keeps Build's manifest and files
    When I open the project
    Then it opens in Build with Run beside Window
    And the estate capabilities stay in the project, one press away

  @scenario:changed-page @providers:ide-js
  Scenario: A changed build needs assembly
    Given a file has changed since assembly
    When the engineer opens the project
    Then Project code says to assemble it again

  @scenario:unsupported-page @providers:run-scenario-circuit,invocation-join
  Scenario: An unsupported binding cannot draw a page
    Given the entry needs a provider the preview cannot call
    When the engineer presses Run
    Then Live preview explains which binding it needs

  @scenario:project-run @providers:ide-js
  Scenario: Find Run in every project
    Given I open an SEJ project of any interface or origin
    When I switch between the feature, the circuit and the SEJ
    Then Run stays beside Window in the project toolbar
    And opening the project starts no run

  @scenario:run-request @providers:ide-js,run-scenario-circuit,invocation-join
  Scenario: Send my own request to a circuit
    Given my saved circuit has a canonical feature and declared inputs
    When I press Run
    Then I can edit the request beside the circuit
    And I see the providers the request can call
    And no provider runs before I submit

  @scenario:watch-request @providers:run-scenario-circuit,invocation-join,sej-editor
  Scenario: Watch the circuit answer my request
    Given I have entered a valid request
    When I press Send request
    Then the circuit lights the input and each operation it reaches
    And I see each live provider run and the outcome
    And I can read the response and change the request without running fixtures

    Examples: the fixtures that prove it
      | fixture               |
      | A request is answered |

  @scenario:explain-run @providers:ide-js,run-scenario-circuit
  Scenario: Understand why my request cannot run
    Given my entry, binding or input is missing or invalid
    When I try to run it
    Then I see what needs fixing and how to proceed
    And no old response or fixture answer stands in for the result

    Examples: the fixtures that prove it
      | fixture                                |
      | A request that is not JSON             |
      | A request with the wrong kind of value |

  @scenario:provider-input @providers:run-scenario-circuit,invocation-join,estate-circuits
  Scenario: Send each provider the fields its input declares
    Given a circuit step asks a provider for a document by capabilityId
    When I press Send request
    Then the provider receives capabilityId where its contract expects it
    And the run evidence shows the request wrapped only when its input declares a wrapper
    And a response missing a required field identifies the provider and field

  @scenario:provider-answer @providers:run-scenario-circuit,invocation-join
  Scenario: Read a provider's record of another run
    Given a provider answers with another run's record, which holds that run's output
    When I press Send request
    Then the circuit reads every field of the record
    And the outcome comes from the provider's own status

  @scenario:run-host @providers:ide-js,run-scenario-circuit,invocation-join
  Scenario: Run a step the frontend kernel answers in this page
    Given a step of my circuit calls a host the kernel declares apart from the page it is called from
    When I press Send request
    Then the kernel answers that step here, held to the contracts the host declares
    And nothing is read from the estate for it
    And a step bound to an estate port is still refused, and says what to do instead

    Examples: the fixtures that prove it
      | fixture                         |
      | A host answers in the page      |
      | An estate port is still refused |

  #@map open.runs = runs
  #@map open.circuit = circuit
  #@map open.given = given
  #@rule ready.estate = filter(open.calls,c,equals(c.kind,"capability"))
  #@rule ready.barred = find(open.calls,c,and(equals(equals(c.kind,"capability"),false),equals(equals(c.kind,"host"),false)))
  #@rule ready.stopped = if(greater-than(length(open.lacks),0),{stage:"input",step:null,provider:null,says:open.lacks.0},if(equals(type(barred),"object"),{stage:"binding",step:barred.step,provider:barred.provider,says:if(equals(barred.kind,"platform"),concat(barred.provider," is an estate port, and a port runs only inside a published capability. Publish this circuit, then send it the request."),concat("Bind this provider in Project code · ",barred.provider))},null))
  #@rule ready = {stopped:stopped,estate:estate,asks:if(equals(type(stopped),"object"),"nobody",if(equals(runs,"converted capability"),"the converter",if(greater-than(length(estate),0),"the estate","nobody")))}
  #@map compare.request = {contractId:"convert-estate-capabilities-request.v1",capabilities:map(filter(open.keeps,k,equals(k.capabilityId,circuit)),k,{namespaceId:k.namespaceId,capabilityId:k.capabilityId})}
  #@map port.calls = ready.estate
  #@rule bound.now = if(equals(type(compare.capabilities),"array"),compare.capabilities,[])
  #@rule bound.moved = filter(now,c,equals(some(open.keeps,k,and(equals(k.namespaceId,c.namespaceId),equals(k.capabilityId,c.capabilityId),equals(type(c.sejDigest),"string"),equals(k.sejDigest,c.sejDigest))),false))
  #@rule bound.held = and(equals(length(moved),0),some(now,c,equals(c.capabilityId,circuit)))
  #@rule bound.names = if(greater-than(length(moved),0),join(flat-map(moved,m,[if(equals(mIndex,0),"",", "),m.capabilityId])),circuit)
  #@rule bound.changed = if(or(equals(equals(ready.asks,"the converter"),false),held),null,{stage:"declaration",step:null,provider:circuit,says:if(equals(type(compare.capabilities),"array"),concat("Nothing was run. The estate’s SEJ has changed since this project was made · ",names),concat("The estate’s SEJ could not be read, so nothing was run. ",compare.code))})
  #@rule bound.reads = if(equals(type(port.reads),"array"),port.reads,[])
  #@rule bound.chosen = map(ready.estate,c,{step:c.step,provider:c.provider,inputs:flat-map(filter(reads,r,and(equals(r.provider,c.provider),equals(r.answers,c.provider),equals(r.contract,"capability-operations.v1"),equals(type(r.digest),"string"),or(equals(type(c.digest),"null"),equals(c.digest,r.digest),equals(c.digest,concat("sha256:",r.digest))))),r,filter(r.inputs,i,and(equals(i.authority,"RESOLVED"),equals(i.state,"RESOLVED"),i.schema,or(equals(type(c.input),"null"),equals(c.input,i.contract)),or(equals(type(c.result),"null"),includes(i.results,c.result)))))})
  #@rule bound.unsure = find(chosen,c,and(equals(ready.asks,"the estate"),equals(equals(length(c.inputs),1),false)))
  #@rule bound.said = lookup(find(reads,r,equals(r.provider,unsure.provider)),"code")
  #@rule bound.stopped = find([ready.stopped,changed,if(equals(type(unsure),"object"),{stage:"declaration",step:unsure.step,provider:unsure.provider,says:concat("The declaration of ",unsure.provider," is missing or has changed. Check its binding before running again.",if(equals(type(said),"string"),concat(" · ",said),""))},null)],x,equals(type(x),"object"))
  #@rule bound = {stopped:stopped,starts:if(equals(type(stopped),"object"),"NO","YES"),calls:map(chosen,c,{step:c.step,provider:c.provider,scenario:c.inputs.0.scenario,contract:c.inputs.0.contract})}
  #@map run.runs = runs
  #@map run.circuit = circuit
  #@map run.given = given
  #@map run.calls = bound.calls
  #@rule came.reached = if(equals(type(run.outcome),"string"),find(open.outcomes,o,equals(o.id,run.outcome)),null)
  #@rule came.stopped = if(equals(type(bound.stopped),"object"),bound.stopped,if(equals(type(run.says),"string"),{stage:run.stage,step:run.step,provider:run.provider,says:run.says},if(equals(type(reached),"null"),{stage:"outcome",step:null,provider:null,says:"No outcome matched. Check the outcome conditions."},null)))
  #@rule came = {stopped:stopped,classification:if(equals(type(stopped),"object"),null,reached.classification),shows:{status:if(equals(type(stopped),"object"),"UNAVAILABLE","SHOWN"),project:project,run:run.run,outcome:if(equals(type(stopped),"object"),null,reached.id),says:stopped.says}}
  #@map display.classification = came.classification
  #@map display.stopped = came.stopped
  #@map display.shows = merge({contractId:"page-run.v1"},came.shows)
  #@map inspect.shows = merge({contractId:"page-run.v1"},came.shows)
  #@rule ended = merge({contractId:"page-run.v1"},came.shows)
  #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","project","run","outcome","says"],"properties":{"contractId":{"const":"page-run.v1"},"status":{"type":"string","enum":["SHOWN","UNAVAILABLE"]},"project":{"type":"string","pattern":"^[A-Za-z0-9-]{1,80}$","maxLength":80},"run":{"type":["string","null"],"minLength":1},"outcome":{"type":["string","null"],"minLength":1},"says":{"type":["string","null"],"minLength":1}}}
  #@case {"label":"A heading is drawn","given":{"project":"5e967f92-b2a9-1806-dead-eb94250f7e9c","runs":"built page","circuit":"hello-world","given":{"region":"greeting","view":[{"tag":"h1","text":"Hello, World!"}]}},"answers":{"open":{"lacks":[],"calls":[],"keeps":[],"outcomes":[{"id":"GREETED","classification":"success"},{"id":"NO_REGION","classification":"failure"}]},"run":{"run":null,"outcome":"GREETED","says":null,"stage":"run","step":null,"provider":null},"display":{"opens":"nothing"}},"outcome":"SHOWN","check":{"status":"SHOWN","run":null,"outcome":"GREETED","says":null}}
  #@case {"label":"The capability asked for is found","given":{"project":"230354ec-ef78-e4e5-a0ff-8fff3ffe91dc","runs":"built page","circuit":"inspect-provider-revision","given":{"capabilityId":"read-declared-identities"}},"answers":{"open":{"lacks":[],"calls":[{"step":"inspect","provider":"read-capability-details","kind":"capability","digest":"053aa395281b41ad13aa1df7d8556dcfe7270661c4cb700c340872a9636d33e1","input":"capability-details-request.v1","result":null}],"keeps":[],"outcomes":[{"id":"INSPECTED","classification":"success"},{"id":"NOT_FOUND","classification":"failure"}]},"port":{"reads":[{"provider":"read-capability-details","answers":"read-capability-details","contract":"capability-operations.v1","digest":"053aa395281b41ad13aa1df7d8556dcfe7270661c4cb700c340872a9636d33e1","code":null,"inputs":[{"scenario":"read-capability-details","authority":"RESOLVED","state":"RESOLVED","contract":"capability-details-request.v1","schema":true,"results":["capability-details.v1"]}]}]},"run":{"run":"2307861a-ea1e-c5b4-47b2-708290aeebe1","outcome":"INSPECTED","says":null,"stage":"run","step":null,"provider":null},"display":{"opens":"nothing"}},"outcome":"SHOWN","check":{"status":"SHOWN","run":"2307861a-ea1e-c5b4-47b2-708290aeebe1","outcome":"INSPECTED","says":null}}
  #@case {"label":"The capability asked for is not in the estate","given":{"project":"230354ec-ef78-e4e5-a0ff-8fff3ffe91dc","runs":"built page","circuit":"inspect-provider-revision","given":{"capabilityId":"no-such-capability"}},"answers":{"open":{"lacks":[],"calls":[{"step":"inspect","provider":"read-capability-details","kind":"capability","digest":"053aa395281b41ad13aa1df7d8556dcfe7270661c4cb700c340872a9636d33e1","input":"capability-details-request.v1","result":null}],"keeps":[],"outcomes":[{"id":"INSPECTED","classification":"success"},{"id":"NOT_FOUND","classification":"failure"}]},"port":{"reads":[{"provider":"read-capability-details","answers":"read-capability-details","contract":"capability-operations.v1","digest":"053aa395281b41ad13aa1df7d8556dcfe7270661c4cb700c340872a9636d33e1","code":null,"inputs":[{"scenario":"read-capability-details","authority":"RESOLVED","state":"RESOLVED","contract":"capability-details-request.v1","schema":true,"results":["capability-details.v1"]}]}]},"run":{"run":"dd72260e-537c-12ab-28b0-650ceca7dc42","outcome":"NOT_FOUND","says":null,"stage":"run","step":null,"provider":null},"display":{"opens":"nothing"}},"outcome":"SHOWN","check":{"status":"SHOWN","run":"dd72260e-537c-12ab-28b0-650ceca7dc42","outcome":"NOT_FOUND","says":null}}
  #@case {"label":"The declared identities are read","given":{"project":"9aeb14bd-4933-d1ac-a3ee-fcf7a4aab1fd","runs":"converted capability","circuit":"read-declared-identities","given":{}},"answers":{"open":{"lacks":[],"calls":[],"keeps":[{"namespaceId":"sidefx:capabilities","capabilityId":"accept-worker-handoff","sejDigest":"sha256:96907929d45a2fdf2800840f2f9142dd15459eb0685b0dbdcdb61150c34c6063"},{"namespaceId":"sidefx:capabilities","capabilityId":"admit-schema-family","sejDigest":"sha256:71f86b48a1bcbc11ccffb432765054cfcdb0ee4381ad1f6e04c34c9135857d07"},{"namespaceId":"sidefx:capabilities","capabilityId":"convert-estate-capabilities","sejDigest":"sha256:10e5aadc6331d495057d98127248871d8b8e0d5c61bb1387548434bfe5b69cd6"},{"namespaceId":"sidefx:capabilities","capabilityId":"diagnose-run-failure","sejDigest":"sha256:43c82f217644f03d52b1ccae7063ea924324659c736e64a7ce02f93832f7c795"},{"namespaceId":"sidefx:capabilities","capabilityId":"read-declared-identities","sejDigest":"sha256:45875340cb2db97efe00f0ce2510559d48fa2d2636e29858eb13d34c0f9bf977"},{"namespaceId":"sidefx:capabilities","capabilityId":"sql-database-reader","sejDigest":"sha256:47675c08bca2eaf68efad1220574075acae7deb317aac7c20e68334afe44cde1"}],"outcomes":[{"id":"NO_MATCH","classification":"failure"},{"id":"READ","classification":"success"},{"id":"STALE_CATALOG","classification":"failure"}]},"compare":{"code":null,"capabilities":[{"namespaceId":"sidefx:capabilities","capabilityId":"read-declared-identities","sejDigest":"sha256:45875340cb2db97efe00f0ce2510559d48fa2d2636e29858eb13d34c0f9bf977"}]},"run":{"run":"6800d801-7e3a-6ced-6d13-fa162546c1a5","outcome":"READ","says":null,"stage":"run","step":null,"provider":"read-declared-identities"},"display":{"opens":"nothing"}},"outcome":"SHOWN","check":{"status":"SHOWN","run":"6800d801-7e3a-6ced-6d13-fa162546c1a5","outcome":"READ","says":null}}
  #@case {"label":"A request is answered","given":{"project":"4aea7bb9-84bd-459a-cefc-8c2f8be6e548","runs":"request","circuit":"read-one-capability","given":{"capabilityId":"read-declared-identities"}},"answers":{"open":{"lacks":[],"calls":[{"step":"inspect","provider":"read-capability-details","kind":"capability","digest":"053aa395281b41ad13aa1df7d8556dcfe7270661c4cb700c340872a9636d33e1","input":"capability-details-request.v1","result":"capability-details.v1"}],"keeps":[],"outcomes":[{"id":"READ","classification":"success"},{"id":"NOT_FOUND","classification":"failure"}]},"port":{"reads":[{"provider":"read-capability-details","answers":"read-capability-details","contract":"capability-operations.v1","digest":"053aa395281b41ad13aa1df7d8556dcfe7270661c4cb700c340872a9636d33e1","code":null,"inputs":[{"scenario":"read-capability-details","authority":"RESOLVED","state":"RESOLVED","contract":"capability-details-request.v1","schema":true,"results":["capability-details.v1"]}]}]},"run":{"run":"d0392655-adcf-d0f3-b91f-50357d2e6b1c","outcome":"READ","says":null,"stage":"outcome","step":"inspect","provider":"read-capability-details"},"display":{"opens":"nothing"}},"outcome":"SHOWN","check":{"status":"SHOWN","run":"d0392655-adcf-d0f3-b91f-50357d2e6b1c","outcome":"READ","says":null}}
  #@case {"label":"A request that is not JSON","given":{"project":"4aea7bb9-84bd-459a-cefc-8c2f8be6e548","runs":"request","circuit":"read-one-capability","given":null},"answers":{"open":{"lacks":["Enter a valid JSON request."],"calls":[{"step":"inspect","provider":"read-capability-details","kind":"capability","digest":"053aa395281b41ad13aa1df7d8556dcfe7270661c4cb700c340872a9636d33e1","input":"capability-details-request.v1","result":"capability-details.v1"}],"keeps":[],"outcomes":[{"id":"READ","classification":"success"},{"id":"NOT_FOUND","classification":"failure"}]},"display":{"opens":"nothing"}},"outcome":"UNAVAILABLE","check":{"status":"UNAVAILABLE","run":null,"outcome":null,"says":"Enter a valid JSON request."}}
  #@case {"label":"A request with the wrong kind of value","given":{"project":"4aea7bb9-84bd-459a-cefc-8c2f8be6e548","runs":"request","circuit":"read-one-capability","given":null},"answers":{"open":{"lacks":["Check capabilityId · is not string"],"calls":[{"step":"inspect","provider":"read-capability-details","kind":"capability","digest":"053aa395281b41ad13aa1df7d8556dcfe7270661c4cb700c340872a9636d33e1","input":"capability-details-request.v1","result":"capability-details.v1"}],"keeps":[],"outcomes":[{"id":"READ","classification":"success"},{"id":"NOT_FOUND","classification":"failure"}]},"display":{"opens":"nothing"}},"outcome":"UNAVAILABLE","check":{"status":"UNAVAILABLE","run":null,"outcome":null,"says":"Check capabilityId · is not string"}}
  #@case {"label":"A host answers in the page","given":{"project":"840bb551-0fac-035b-dd37-f6b532c1f794","runs":"request","circuit":"walk-a-page","given":{"address":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","ready":"[data-t=\"act:new-project\"]","presses":[],"settle":5,"browser":"fresh"}},"answers":{"open":{"lacks":[],"calls":[{"step":"walked","provider":"walk","kind":"host","digest":null,"input":null,"result":null}],"keeps":[],"outcomes":[{"id":"WALKED","classification":"success"},{"id":"NOT_OFFERED","classification":"failure"},{"id":"NOT_READY","classification":"failure"},{"id":"NO_BROWSER","classification":"failure"},{"id":"REFUSED","classification":"failure"},{"id":"UNAVAILABLE","classification":"failure"}]},"run":{"run":null,"outcome":"NO_BROWSER","says":null,"stage":"outcome","step":"walked","provider":"walk"},"display":{"opens":"nothing"}},"outcome":"SHOWN","check":{"status":"SHOWN","run":null,"outcome":"NO_BROWSER","says":null}}
  #@case {"label":"An estate port is still refused","given":{"project":"840bb551-0fac-035b-dd37-f6b532c1f794","runs":"request","circuit":"walk-a-page","given":{"address":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","ready":"[data-t=\"act:new-project\"]","presses":[],"settle":5,"browser":"fresh"}},"answers":{"open":{"lacks":[],"calls":[{"step":"walked","provider":"sfx-application-walk-port.v1","kind":"platform","digest":null,"input":null,"result":null}],"keeps":[],"outcomes":[{"id":"WALKED","classification":"success"},{"id":"NOT_OFFERED","classification":"failure"},{"id":"NOT_READY","classification":"failure"},{"id":"NO_BROWSER","classification":"failure"},{"id":"REFUSED","classification":"failure"},{"id":"UNAVAILABLE","classification":"failure"}]},"display":{"opens":"nothing"}},"outcome":"UNAVAILABLE","check":{"status":"UNAVAILABLE","run":null,"outcome":null,"says":"sfx-application-walk-port.v1 is an estate port, and a port runs only inside a published capability. Publish this circuit, then send it the request."}}
