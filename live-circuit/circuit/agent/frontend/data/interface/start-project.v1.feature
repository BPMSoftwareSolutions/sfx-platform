@capability:start-project.v1
Feature: Start a project in Project code
  As an engineer
  I want one way to start a project, saying what it starts from
  So that I know what I am making before I press Create, and where it opens.

  Project code lists my projects beside New project. New software opens in Build with its manifest. A GitHub repository opens in Transform at its commit. Empty opens in Transform for code I bring from a conversation. Java, C#, Node and Python each write a small project of their own, and it opens in the code workspace. Estate capabilities converts the ones I select, and those they call, into one project that keeps their Gherkin, SEJ and fixtures. A run converts every estate capability its kept evidence reached the same way, and the project records the run. Create says what it waits for. Each project keeps what it starts from, whether it is work or a test and who made it, and an agent opens its test again before it makes another. Identity issues the project ID. If creation fails I can see why and try again with my choices intact.

  Background:
    Given the input project-start-request.v1
      | field        | type              | what it is                                                                                         | schema                                                                                                                     |
      | name         | string            | The project's name, as the engineer types it; null for a repository named after itself.            | {"type":["string","null"],"minLength":1,"maxLength":80}                                                                    |
      | start        | string            | What the engineer chose in Starts from.                                                            | {"type":"string","enum":["software","repository","estate","run","empty"]}                                                  |
      | capabilities | array             | The estate capabilities selected together, empty for other starts.                                 | {"type":"array","uniqueItems":true,"items":{"type":"object","required":["capabilityId","namespaceId","definitionDigest"]}} |
      | interface    | string            | How users reach new software, ui for a run with a user interface, or null.                         | {"type":["string","null"],"enum":["cli","ui","api","agent",null]}                                                          |
      | repository   | string            | The public GitHub repository's address, at a full commit if given; null for any other start.       | {"type":["string","null"],"maxLength":300}                                                                                 |
      | run          | string            | The run ID entered or read from an Explorer link, or null for any other start.                     | {"type":["string","null"],"pattern":"^[A-Za-z0-9-]{8,80}$"}                                                                |
      | language     | string (optional) | The language its first files are written in, or null for a project that starts with none.          | {"type":["string","null"],"enum":["java","csharp","node","python",null]}                                                   |
      | source       | string (optional) | What it would start from, as the project keeps it: a repository, a run, its capabilities, or null. | {"type":["string","null"],"maxLength":400}                                                                                 |
      | purpose      | string (optional) | Whether the project is my work or a test. Work when it isn’t said.                                 | {"type":"string","enum":["work","test"]}                                                                                   |
      | maker        | string (optional) | Whether a person or an agent makes it. A person when it isn’t said.                                | {"type":"string","enum":["person","agent"]}                                                                                |
    When Start a project in Project code: make the project the form says, from what it starts from, and open it where that start opens.
    Then it ends at one of its outcomes in project-start-result.v1
      | outcome  | classification | what it means                                                                                               | decided by                 |
      | OPENED   | success        | Identity made the project and it opened in Build, Transform, the code workspace or the debugger.            | ended.status is "OPENED"   |
      | REOPENED | success        | An agent’s test project that starts the same way was already there. It opened, and none was made.           | ended.status is "REOPENED" |
      | REFUSED  | failure        | The project couldn't be made or read. Say why in New project, keep what was typed, and offer Make it again. | ended.status is "REFUSED"  |
    And it calls its providers
      | step      | provider                             | kind       | takes                      | spec                                 | what it is asked for                                                                                                                                |
      | form      | ide-js                               | module     | asked                      | ide-js                               | Check what the form says against this contract, and name what doesn’t hold.                                                                         |
      | look      | sda-authority-transformation-port.v1 | module     | project-start-request.v1   | sda-authority-transformation-port.v1 | Decide whether an agent’s test could already be there.                                                                                              |
      | tests     | list-agent-conversations             | capability | start                      | list-agent-conversations             | Only when look.looks is "YES", list the engineer’s test projects, each with what it starts from.                                                    |
      | begin     | sda-authority-transformation-port.v1 | module     | project-start-request.v1   | sda-authority-transformation-port.v1 | Decide whether a test is opened again, and what is read before a project is made.                                                                   |
      | reached   | run-reads                            | module     | run                        | workbench/js/reads.js runRead        | Only when begin.reads is "the run", name every capability the run reached, from its kept events and graphs. Reading admits no run.                  |
      | choose    | estate-circuits                      | platform   | reached                    | /workspace/circuits                  | Only when reached.read is "YES", list the estate’s capabilities by those names, each at its revision.                                               |
      | pinned    | sda-authority-transformation-port.v1 | module     | project-start-request.v1   | sda-authority-transformation-port.v1 | Decide which capabilities are converted, and name each one the estate doesn’t list plainly.                                                         |
      | convert   | convert-estate-capabilities          | capability | capabilities, gaps, origin | convert-estate-capabilities          | Only when pinned.converts is "YES", convert them, and those they call, into the project’s files.                                                    |
      | index     | host-catalog-index                   | platform   | needs                      | /workspace/host-catalog/index        | Only when begin.reads is "the repository", name the commands it needs that the catalogue doesn’t publish. Reading starts none of them.              |
      | published | sda-authority-transformation-port.v1 | module     | project-start-request.v1   | sda-authority-transformation-port.v1 | Decide whether the repository can be read.                                                                                                          |
      | read      | read-public-source-repository        | capability | repository                 | read-public-source-repository        | Only when published.reads is "YES", list the public repository’s files at its commit.                                                               |
      | sources   | sda-authority-transformation-port.v1 | module     | project-start-request.v1   | sda-authority-transformation-port.v1 | Decide whether its files can be a project, and which markup its scripts are named for.                                                              |
      | file      | read-public-source-file              | capability | commit, markup             | read-public-source-file              | Only when sources.reads is "YES", read every script at that commit, and the markup each one is named for, all pinned by digest, and find what runs. |
      | ready     | sda-authority-transformation-port.v1 | module     | project-start-request.v1   | sda-authority-transformation-port.v1 | Decide whether a project is made, what it is named and when it opens.                                                                               |
      | make      | arrange-agent-conversation           | capability | name, opens                | arrange-agent-conversation           | Only when ready.makes is "YES", make the project.                                                                                                   |
      | made      | sda-authority-transformation-port.v1 | module     | project-start-request.v1   | sda-authority-transformation-port.v1 | Decide whether identity made it, and whether there are files to keep.                                                                               |
      | keep      | send-agent-message                   | capability | project                    | send-agent-message                   | Only when made.keeps is "YES", keep the project’s files.                                                                                            |
      | saved     | read-agent-project                   | capability | project                    | read-agent-project                   | Only when keep.kept is "YES", read the project back and compare every file with what was sent.                                                      |
      | listed    | list-agent-conversations             | capability | project                    | list-agent-conversations             | Only when saved.same is "YES", list the engineer’s projects, the new one among them.                                                                |
      | came      | sda-authority-transformation-port.v1 | module     | project-start-request.v1   | sda-authority-transformation-port.v1 | Decide whether the project opens and where, or why there is none.                                                                                   |
      | opened    | ide-js                               | module     | project, stopped           | ide-js                               | Open the project, or say in New project why there is none, with what was typed kept.                                                                |
      | noted     | arrange-my-projects                    | capability | projects, change           | arrange-my-projects                    | Only when came.notes is "YES", keep what it starts from, whether it is work or a test, and who made it, with the engineer’s list.                   |
      | ended     | sda-authority-transformation-port.v1 | module     | project-start-request.v1   | sda-authority-transformation-port.v1 | Say what this press of Create came to.                                                                                                              |

  @scenario:one-way-in @providers:ide-js,list-agent-conversations
  Scenario: Project code offers one way to start a project
    Given the engineer opens Project code with no project chosen
    When the page draws the chooser
    Then Project code shows the engineer's projects and one New project: its name, what it starts from, and Create

  @scenario:start-software @providers:ide-js,arrange-agent-conversation
  Scenario: New software opens in Build
    Given the engineer has named a new project, chosen New software and how its user reaches it
    When the engineer presses Create
    Then identity makes the project, and it opens in Build, empty but for its manifest

    Examples: the fixtures that prove it
      | fixture                     |
      | New software opens in Build |

  @scenario:start-repository @providers:ide-js,read-public-source-repository,arrange-agent-conversation,host-catalog-index,read-public-source-file,send-agent-message,list-agent-conversations
  Scenario: A GitHub repository opens in Transform
    Given the engineer has chosen A GitHub repository and entered its address
    When the engineer presses Create
    Then the repository is read at its commit into a project named after it, and it opens in Transform

    Examples: the fixtures that prove it
      | fixture                           |
      | An address with no repository     |
      | A public repository at its commit |

  @scenario:bring-markup @providers:read-public-source-repository,read-public-source-file
  Scenario: Bring the markup a script is named for
    Given a repository where a script stands beside a markup file and is named for it
    When its files are read
    Then that markup joins the project as it was written, pinned by its digest
    And markup no script is named for is left in the repository
    And the file the project opens first is still one of its scripts

    Examples: the fixtures that prove it
      | fixture                                           |
      | A repository whose script is named for its markup |

  @scenario:reuse-saved-page @providers:ide-js,read-public-source-repository,arrange-agent-conversation,send-agent-message,read-public-source-file,read-agent-project
  Scenario: Open a library with the page I already made for it
    Given the repository has no page of its own, and I keep a project with its name
    When I leave Reuse my saved page checked and press Create
    Then my page joins the new project only when its library matches the repository's files exactly
    And my saved drawings stay in the project they belong to
    And without a match the repository opens alone

  @scenario:select-shown @providers:ide-js
  Scenario: Select every capability my search shows
    Given I choose Estate capabilities and my search shows several
    When I press Select the shown
    Then every capability shown is selected
    And those I selected before stay selected
    And pressing it again clears only the ones shown

  @scenario:start-estate @providers:ide-js,convert-estate-capabilities,arrange-agent-conversation,send-agent-message,estate-circuits,read-agent-project
  Scenario: Convert several estate capabilities into one project
    Given I choose Estate capabilities and name my project
    When I search, select one or more capabilities and press Create
    Then one project keeps each one's canonical Gherkin, SEJ and fixtures, exactly as the estate has them
    And every capability they call by name is in the project too, with the capability that calls it
    And each one keeps its revision and the digests of its Gherkin and its SEJ
    And Explorer opens them without running them

    Examples: the fixtures that prove it
      | fixture                      |
      | One capability of the estate |

  @scenario:name-estate-gaps @providers:ide-js,convert-estate-capabilities
  Scenario: Name what a converted capability is missing
    Given a capability I select has no Gherkin of its own, a scenario nothing runs, or a call it chooses while it runs
    When the project opens
    Then the project names the capability and says what is missing
    And its SEJ is still in the project, and every scenario it can run opens
    And nothing is written in place of its Gherkin

  @scenario:nothing-converted @providers:ide-js,convert-estate-capabilities
  Scenario: Make no project when nothing can be converted
    Given none of the capabilities I select has a scenario to run
    When I press Create
    Then New project says why for each one
    And no project is made

  @scenario:reopen-estate @providers:ide-js
  Scenario: Keep a project on the revisions I chose
    Given the estate has changed since I created the project
    When I reopen the project
    Then it opens the Gherkin, SEJ and fixtures it keeps
    And I can debug every capability in it without reading the estate
    And a kept file that no longer matches its digest is named

  @scenario:start-run @providers:ide-js,run-reads,convert-estate-capabilities,arrange-agent-conversation,send-agent-message,estate-circuits,read-agent-project
  Scenario: A run's capabilities become one project
    Given I choose A run, name my project and enter a run's id
    When I press Create
    Then the run's kept evidence names every capability the run reached
    And one project keeps each reached estate capability's canonical Gherkin, SEJ and fixtures, exactly as the estate has them
    And every capability they call by name is in the project too, with the capability that calls it
    And scenarios/estate.json records the run the project was made from

  @scenario:start-run-ui @providers:ide-js,run-reads,convert-estate-capabilities,arrange-agent-conversation,send-agent-message,estate-circuits,read-agent-project
  Scenario: Start a user interface from a run
    Given I choose A run and name my project
    And I enter the run ID or paste its Live circuit or Experience link
    And I select Create a user interface
    When I press Create
    Then one project opens in Build with User interface selected
    And the run experience is the application's user interface
    And Create generates the application sources without asking for a second project
    And Estate capabilities opens the run's converted circuits
    And reopening the project keeps both workspaces
    And the project records only the run ID from the link

    Examples: the fixtures that prove it
      | fixture                             |
      | A run opens with its user interface |

  @scenario:source-run @providers:ide-js
  Scenario: Follow a converted project back to its run
    Given I open project.json in Estate capabilities for a project made from a run
    When I follow Source run
    Then Explorer opens the recorded run in the estate

  @scenario:invalid-run-link @providers:ide-js
  Scenario: Wait for one run ID
    Given I choose A run and name my project
    When I paste an Explorer link with no run ID or more than one run ID
    Then Create waits for a run ID or Explorer link
    And no project is made

  @scenario:name-run-gaps @providers:ide-js,run-reads,convert-estate-capabilities,estate-circuits
  Scenario: Name what the run reached that the estate does not list
    Given the run reached a capability the estate's catalogue does not list plainly
    When the project opens
    Then the project names the capability and says what is missing
    And nothing is written in its place

  @scenario:run-reads-nothing @providers:ide-js,run-reads,estate-circuits
  Scenario: Make no project when the run cannot name a capability
    Given the run cannot be read, or it reached no capability the estate lists
    When I press Create
    Then New project says why and keeps what was typed
    And no project is made

    Examples: the fixtures that prove it
      | fixture                |
      | A run that isn’t there |

  @scenario:start-empty @providers:ide-js,arrange-agent-conversation
  Scenario: An empty project waits for code from a conversation
    Given the engineer has named a new project and chosen Empty
    When the engineer presses Create
    Then identity makes the project, and it opens in Transform for code brought from a conversation

  @scenario:start-language @providers:ide-js,arrange-agent-conversation
  Scenario: Start in the language I already use
    Given I have named a new project and chosen Java, C#, Node or Python
    When I press Create
    Then identity makes the project, and its first files are written in that language
    And it opens in the code workspace on its main file

  @scenario:record-purpose @providers:ide-js,arrange-agent-conversation,arrange-my-projects
  Scenario: A project records what it is for
    Given I have named a new project and chosen what it starts from
    When I choose My work or Test projects and press Create
    Then the project keeps what it starts from, whether it is work or a test, and who made it
    And Project code lists it with my work or among my tests

    Examples: the fixtures that prove it
      | fixture                         |
      | A test project made by an agent |

  @scenario:reopen-test @providers:ide-js,list-agent-conversations
  Scenario: An agent opens its test again before it makes another
    Given an agent is making a test project, and one that starts from the same thing is already there
    When it presses Create
    Then the test already there opens, with what it keeps
    And no project is made
    And an archived test isn't opened again, so archiving it makes room for a new one

    Examples: the fixtures that prove it
      | fixture                                  |
      | An agent’s test that starts the same way |

  @scenario:create-waits @providers:ide-js
  Scenario: Create says what it waits for
    Given New project leaves its name, its start, how its user reaches it or a repository's address unsaid
    When the engineer looks at Create
    Then Create stays unlit and says beside it what it waits for

  @scenario:start-refused @providers:ide-js,arrange-agent-conversation
  Scenario: A refusal keeps what was typed
    Given identity couldn't make the project
    When its answer comes back
    Then New project says why, keeps what was typed, and offers Make it again

  @scenario:start-departs @providers:ide-js
  Scenario: Name what doesn't hold before anything is made
    Given what I typed breaks the request's contract, such as a name longer than 80 characters
    When I press Create
    Then New project names what doesn't hold
    And what I typed stays in the form
    And no project is made

    #@map form.asked = {contractId:"project-start-request.v1",name:name,start:start,capabilities:capabilities,interface:interface,repository:repository,run:run,language:language,source:source,purpose:purpose,maker:maker}
    #@rule look = {looks:if(and(equals(type(form.says),"null"),equals(purpose,"test"),equals(maker,"agent")),"YES","NO")}
    #@map tests.start = start
    #@rule begin.again = find(if(equals(type(tests.projects),"array"),tests.projects,[]),t,and(equals(t.start,start),equals(t.source,source)))
    #@rule begin = {opens:if(equals(type(again),"object"),again.projectId,null),reads:if(or(equals(type(form.says),"string"),equals(type(tests.code),"string"),equals(type(again),"object")),"nothing",if(equals(start,"run"),"the run",if(equals(start,"repository"),"the repository","nothing"))),needs:["read-public-source-repository","read-public-source-file","arrange-agent-conversation","send-agent-message","parse-frontend-syntax"]}
    #@map reached.run = run
    #@map choose.reached = reached.capabilities
    #@rule pinned.wanted = if(equals(type(choose.capabilities),"array"),reached.capabilities,[])
    #@rule pinned.found = map(wanted,w,{capability:w.capability,namespace:w.namespace,pins:filter(choose.capabilities,p,and(equals(p.capabilityId,w.capability),or(equals(type(w.namespace),"null"),equals(p.namespaceId,w.namespace))))})
    #@rule pinned.plain = flat-map(filter(found,f,equals(length(f.pins),1)),f,f.pins)
    #@rule pinned.pins = if(equals(start,"run"),filter(plain,p,equals(some(slice(plain,0,pIndex),q,and(equals(q.capabilityId,p.capabilityId),equals(q.namespaceId,p.namespaceId))),false)),capabilities)
    #@rule pinned.gaps = map(filter(found,f,equals(equals(length(f.pins),1),false)),f,{capabilityId:f.capability,namespaceId:if(equals(type(f.namespace),"null"),"",f.namespace),gap:if(equals(length(f.pins),0),"NOT_IN_ESTATE","AMBIGUOUS_IN_ESTATE"),says:concat("Run ",slice(run,0,8)," reached it, and the estate",if(equals(length(f.pins),0),"’s catalogue does not list it.",concat(" lists it in ",length(f.pins)," namespaces; the run does not say which.")))})
    #@rule pinned.stopped = find([form.says,tests.code,reached.code,choose.code,if(and(equals(type(begin.opens),"null"),equals(start,"run"),equals(length(pins),0)),"RUN_CONVERTS_NOTHING",null)],x,equals(type(x),"string"))
    #@rule pinned = {stopped:stopped,pins:pins,gaps:gaps,converts:if(and(equals(type(stopped),"null"),equals(type(begin.opens),"null"),or(equals(start,"estate"),equals(start,"run"))),"YES","NO")}
    #@map convert.capabilities = pinned.pins
    #@map convert.gaps = pinned.gaps
    #@map convert.origin = reached.origin
    #@map index.needs = begin.needs
    #@rule published.stopped = if(equals(type(index.code),"string"),index.code,if(and(equals(type(index.unpublished),"array"),greater-than(length(index.unpublished),0)),concat("UNPUBLISHED ",index.unpublished.0),null))
    #@rule published = {stopped:stopped,reads:if(and(equals(begin.reads,"the repository"),equals(type(stopped),"null")),"YES","NO")}
    #@map read.repository = repository
    #@rule sources.markup = if(equals(type(read.beside),"array"),filter(read.beside,m,and(matches(m,"(?:[a-zA-Z0-9_-][a-zA-Z0-9_.-]*/)*[a-zA-Z0-9_-][a-zA-Z0-9_.-]*[.](?:razor|cshtml|html|htm)"),some([".js",".mjs",".ts",".mts"],e,includes(read.scripts,concat(m,e))))),[])
    #@rule sources.stopped = find([read.code,if(equals(read.sources,0),"GITHUB_EMPTY",null),if(and(equals(type(read.sources),"number"),greater-than(add(read.sources,length(markup)),98)),"GITHUB_LIMIT",null),if(equals(type(read.unsafe),"string"),concat("GITHUB_PATH ",read.unsafe),null)],x,equals(type(x),"string"))
    #@rule sources = {stopped:stopped,reads:if(and(equals(published.reads,"YES"),equals(type(stopped),"null")),"YES","NO"),markup:markup}
    #@map file.commit = read.commit
    #@map file.markup = sources.markup
    #@rule ready.stopped = find([pinned.stopped,convert.code,published.stopped,sources.stopped,file.code],x,equals(type(x),"string"))
    #@rule ready = {stopped:stopped,makes:if(or(equals(type(stopped),"string"),equals(type(begin.opens),"string")),"NO","YES"),name:if(equals(type(name),"string"),name,file.name),opens:if(or(equals(start,"software"),equals(start,"empty")),"at once","once its files are kept")}
    #@map make.name = ready.name
    #@map make.opens = ready.opens
    #@rule made.untold = and(equals(equals(make.status,"REFUSED"),false),includes(["RUN_UNFINISHED","AGENT_OCCURRENCE_INVALID","ANSWER_DEPARTS_FROM_CONTRACT"],make.code))
    #@rule made.whole = and(equals(make.status,"KEPT"),equals(make.command,"arrange-agent-conversation"),equals(make.named,ready.name),or(equals(type(make.is),"null"),equals(make.is,make.project)))
    #@rule made.stopped = if(equals(ready.makes,"NO"),null,if(equals(ready.opens,"at once"),if(and(equals(type(make.project),"string"),or(untold,equals(type(make.code),"null"))),null,if(equals(type(make.code),"string"),make.code,"NOT_MADE")),if(and(equals(type(make.project),"string"),whole),null,if(equals(type(make.code),"string"),make.code,"PROJECT_NOT_CREATED"))))
    #@rule made = {stopped:stopped,keeps:if(and(equals(ready.makes,"YES"),equals(ready.opens,"once its files are kept"),equals(type(stopped),"null")),"YES","NO")}
    #@map keep.project = make.project
    #@map saved.project = make.project
    #@map listed.project = make.project
    #@rule came.stopped = find([ready.stopped,made.stopped,keep.code,saved.code,if(equals(saved.same,"NO"),if(equals(start,"repository"),"GITHUB_CHANGED","ESTATE_PROJECT_CHANGED"),null),listed.code,if(and(equals(start,"repository"),equals(listed.listed,"NO")),"PROJECT_NOT_LISTED",null)],x,equals(type(x),"string"))
    #@rule came.place = if(or(equals(start,"software"),equals(type(interface),"string")),"build",if(or(equals(start,"estate"),equals(start,"run")),"debugger",if(equals(type(language),"string"),"code","transform")))
    #@rule came = {stopped:stopped,project:if(equals(type(begin.opens),"string"),begin.opens,if(equals(type(made.stopped),"string"),null,make.project)),opens:if(or(equals(type(stopped),"string"),equals(type(begin.opens),"string")),null,place),notes:if(and(equals(type(stopped),"null"),equals(type(begin.opens),"null")),"YES","NO")}
    #@map opened.project = if(equals(type(begin.opens),"string"),begin.opens,make.project)
    #@map opened.stopped = came.stopped
    #@map noted.projects = [make.project]
    #@map noted.change = merge({start:start,purpose:if(equals(type(purpose),"string"),purpose,"work"),maker:if(equals(type(maker),"string"),maker,"person")},if(equals(type(source),"string"),{source:source},{}))
    #@rule ended = {contractId:"project-start-result.v1",status:if(equals(type(came.stopped),"string"),"REFUSED",if(equals(type(begin.opens),"string"),"REOPENED","OPENED")),project:came.project,opens:came.opens,code:came.stopped,noted:if(equals(came.notes,"NO"),null,if(equals(noted.status,"KEPT"),"YES","NO"))}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","project","opens","code","noted"],"properties":{"contractId":{"const":"project-start-result.v1"},"status":{"type":"string","enum":["OPENED","REOPENED","REFUSED"]},"project":{"type":["string","null"],"minLength":1},"opens":{"enum":["build","transform","debugger","code",null]},"code":{"type":["string","null"],"minLength":1},"noted":{"enum":["YES","NO",null]}}}
    #@case {"label":"A run that isn’t there","given":{"name":"Start check","start":"run","capabilities":[],"interface":null,"repository":null,"run":"00000000-0000-4000-8000-000000000000"},"answers":{"form":{"says":null},"tests":null,"reached":{"code":"HTTP_404"},"choose":null,"convert":null,"index":null,"read":null,"file":null,"make":null,"keep":null,"saved":null,"listed":null,"opened":null,"noted":null},"outcome":"REFUSED","check":{"code":"HTTP_404","noted":null,"opens":null,"project":null,"status":"REFUSED"}}
    #@case {"label":"An address with no repository","given":{"name":"Start check","start":"repository","capabilities":[],"interface":null,"repository":"https://github.com/jonschlinkert","run":null},"answers":{"form":{"says":null},"tests":null,"reached":null,"choose":null,"convert":null,"index":{"code":null,"unpublished":[]},"read":{"code":"GITHUB_URL"},"file":null,"make":null,"keep":null,"saved":null,"listed":null,"opened":null,"noted":null},"outcome":"REFUSED","check":{"code":"GITHUB_URL","noted":null,"opens":null,"project":null,"status":"REFUSED"}}
    #@case {"label":"New software opens in Build","given":{"name":"Start check · software","start":"software","capabilities":[],"interface":"cli","repository":null,"run":null},"answers":{"form":{"says":null},"tests":null,"reached":null,"choose":null,"convert":null,"index":null,"read":null,"file":null,"make":{"code":null,"project":"e063014f-bb62-de44-bd85-c2d8a8a81b8b","status":"KEPT","command":"arrange-agent-conversation","named":"Start check · software","is":null},"keep":null,"saved":null,"listed":null,"opened":null,"noted":{"status":"KEPT","code":null}},"outcome":"OPENED","check":{"code":null,"noted":"YES","opens":"build","project":"e063014f-bb62-de44-bd85-c2d8a8a81b8b","status":"OPENED"}}
    #@case {"label":"One capability of the estate","given":{"name":"Start check · estate","start":"estate","capabilities":[{"namespaceId":"sidefx:capabilities","capabilityId":"read-declared-identities","definitionDigest":"sha256:e69905cac3868896399b44b70e438167a6df95c60116234ad611df451bd4ad1b","rootScenarioId":"read-declared-identities"}],"interface":null,"repository":null,"run":null},"answers":{"form":{"says":null},"tests":null,"reached":null,"choose":null,"convert":{"code":null,"files":3},"index":null,"read":null,"file":null,"make":{"code":null,"project":"ff8b793c-3fe9-8b3c-3d4b-fd6e963ab55b","status":"KEPT","command":"arrange-agent-conversation","named":"Start check · estate","is":null},"keep":{"code":null,"kept":"YES"},"saved":{"code":null,"same":"YES"},"listed":{"code":null,"listed":"YES"},"opened":null,"noted":{"status":"KEPT","code":null}},"outcome":"OPENED","check":{"code":null,"noted":"YES","opens":"debugger","project":"ff8b793c-3fe9-8b3c-3d4b-fd6e963ab55b","status":"OPENED"}}
    #@case {"label":"A public repository at its commit","given":{"name":null,"start":"repository","capabilities":[],"interface":null,"repository":"https://github.com/jonschlinkert/is-odd","run":null},"answers":{"form":{"says":null},"tests":null,"reached":null,"choose":null,"convert":null,"index":{"code":null,"unpublished":[]},"read":{"code":null,"commit":"a80ee0d831a8ee69f1fad5b4673491847975eb26","sources":2,"unsafe":null},"file":{"code":null,"name":"is-odd · a80ee0d8","files":3,"entry":"index.js","pageFrom":null},"make":{"code":null,"project":"08caad08-4ea2-7aec-b0e3-b64003d41a10","status":"KEPT","command":"arrange-agent-conversation","named":"is-odd · a80ee0d8","is":null},"keep":{"code":null,"kept":"YES"},"saved":{"code":null,"same":"YES"},"listed":{"code":null,"listed":"YES"},"opened":null,"noted":{"status":"KEPT","code":null}},"outcome":"OPENED","check":{"code":null,"noted":"YES","opens":"transform","project":"08caad08-4ea2-7aec-b0e3-b64003d41a10","status":"OPENED"}}
    #@case {"label":"A run opens with its user interface","given":{"name":"Start check · run","start":"run","capabilities":[],"interface":"ui","repository":null,"run":"2307861a-ea1e-c5b4-47b2-708290aeebe1"},"answers":{"form":{"says":null},"tests":null,"reached":{"code":null,"read":"YES","origin":{"runId":"2307861a-ea1e-c5b4-47b2-708290aeebe1","capabilityId":"read-capability-details","namespaceId":"sidefx:capabilities"},"capabilities":[{"capability":"read-capability-details","namespace":"sidefx:capabilities"}]},"choose":{"code":null,"capabilities":[{"namespaceId":"sidefx:capabilities","capabilityId":"read-capability-details","definitionDigest":"sha256:053aa395281b41ad13aa1df7d8556dcfe7270661c4cb700c340872a9636d33e1","rootScenarioId":"read-capability-details"}]},"convert":{"code":null,"files":30},"index":null,"read":null,"file":null,"make":{"code":null,"project":"0840ef40-0555-92d8-f457-428e88b25df1","status":"KEPT","command":"arrange-agent-conversation","named":"Start check · run","is":null},"keep":{"code":null,"kept":"YES"},"saved":{"code":null,"same":"YES"},"listed":{"code":null,"listed":"YES"},"opened":null,"noted":{"status":"KEPT","code":null}},"outcome":"OPENED","check":{"code":null,"noted":"YES","opens":"build","project":"0840ef40-0555-92d8-f457-428e88b25df1","status":"OPENED"}}
    #@case {"label":"A repository whose script is named for its markup","given":{"name":"Start check · markup","start":"repository","capabilities":[],"interface":null,"repository":"https://github.com/BPMSoftwareSolutions/fpa-score","run":null},"answers":{"form":{"says":null},"tests":null,"reached":null,"choose":null,"convert":null,"index":{"code":null,"unpublished":[]},"read":{"code":null,"commit":"ab81f4d5f012bedb9813e86d1939cd1b5adf29ac","sources":1,"unsafe":null,"scripts":["FpaScoreWeb/FpaScoreWeb/Components/Layout/ReconnectModal.razor.js"],"beside":["FpaScoreWeb/FpaScoreWeb/Components/Layout/MainLayout.razor","FpaScoreWeb/FpaScoreWeb/Components/Layout/MainLayout.razor.css","FpaScoreWeb/FpaScoreWeb/Components/Layout/ReconnectModal.razor","FpaScoreWeb/FpaScoreWeb/Components/Layout/ReconnectModal.razor.css"]},"file":{"code":null,"name":"fpa-score · ab81f4d5","files":3,"entry":"FpaScoreWeb/FpaScoreWeb/Components/Layout/ReconnectModal.razor.js","pageFrom":null},"make":{"code":null,"project":"39b3b8f4-1ce9-ffc0-653c-28a4c1b40723","status":"KEPT","command":"arrange-agent-conversation","named":"Start check · markup","is":null},"keep":{"code":null,"kept":"YES"},"saved":{"code":null,"same":"YES"},"listed":{"code":null,"listed":"YES"},"opened":null,"noted":{"status":"KEPT","code":null}},"outcome":"OPENED","check":{"code":null,"noted":"YES","opens":"transform","project":"39b3b8f4-1ce9-ffc0-653c-28a4c1b40723","status":"OPENED"}}
    #@case {"label":"A test project made by an agent","given":{"name":"A test reached by API","start":"software","capabilities":[],"interface":"api","repository":null,"run":null,"source":"api","purpose":"test","maker":"agent"},"answers":{"form":{"says":null},"tests":{"code":null,"projects":[{"projectId":"d216a021-544d-8359-2853-07957657de81","start":"software","source":"cli"}]},"reached":null,"choose":null,"convert":null,"index":null,"read":null,"file":null,"make":{"code":null,"project":"be41b4cd-7ecd-450d-9cd4-45035b46b803","status":"KEPT","command":"arrange-agent-conversation","named":"A test reached by API","is":null},"keep":null,"saved":null,"listed":null,"opened":null,"noted":{"status":"KEPT","code":null}},"outcome":"OPENED","check":{"code":null,"noted":"YES","opens":"build","project":"be41b4cd-7ecd-450d-9cd4-45035b46b803","status":"OPENED"}}
    #@case {"label":"An agent’s test that starts the same way","given":{"name":"Another command line test","start":"software","capabilities":[],"interface":"cli","repository":null,"run":null,"source":"cli","purpose":"test","maker":"agent"},"answers":{"form":{"says":null},"tests":{"code":null,"projects":[{"projectId":"d216a021-544d-8359-2853-07957657de81","start":"software","source":"cli"}]},"reached":null,"choose":null,"convert":null,"index":null,"read":null,"file":null,"make":null,"keep":null,"saved":null,"listed":null,"opened":null,"noted":null},"outcome":"REOPENED","check":{"code":null,"noted":null,"opens":null,"project":"d216a021-544d-8359-2853-07957657de81","status":"REOPENED"}}
