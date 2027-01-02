@capability:open-saved-project.v1
Feature: Open a saved project
  As an engineer
  I want a project to open with everything it keeps, as what it was last
  So that I carry on from where the work stands, and I am told when something couldn’t be read.

  A project keeps its changes, and what was made from them: Build’s files, files in my own language, estate capabilities, a run’s application, a transformation. One decision covers what is read, what it opens as and what is read once it stands.

  Background:
    Given the input open-saved-project-request.v1
      | field   | type   | what it is                                                    | schema                                     |
      | project | string | The project the address names; null for the list of projects. | {"type":["string","null"],"maxLength":120} |
    When the engineer opens a project’s address, or the list of projects
    Then it ends at one of its outcomes in saved-project.v1
      | outcome      | classification | what it means                                                                             | decided by                     |
      | OPENED       | success        | The project stands with what it keeps, as what it was last.                               | ended.status is "OPENED"       |
      | LISTED       | success        | No project is named, and the engineer’s projects are listed.                              | ended.status is "LISTED"       |
      | NOT_FOUND    | failure        | The engineer’s list doesn’t hold the project. Say so, and list the ones it does.          | ended.status is "NOT_FOUND"    |
      | UNREAD       | failure        | A read was refused, went unanswered or broke its contract. Name the project and the code. | ended.status is "UNREAD"       |
      | NOT_LAID_OUT | failure        | The project was read and couldn’t be set out. Say why, and that what was saved is safe.   | ended.status is "NOT_LAID_OUT" |
    And it calls its providers
      | step     | provider                             | kind       | takes                         | spec                                 | what it is asked for                                                                                                                             |
      | stands   | ide-js                               | module     | asked                         | ide-js                               | Say whether this project was just made here, and whether the list of projects has been read.                                                     |
      | asks     | sda-authority-transformation-port.v1 | module     | open-saved-project-request.v1 | sda-authority-transformation-port.v1 | Decide whether the list of projects is read.                                                                                                     |
      | listed   | list-agent-conversations             | capability | project                       | list-agent-conversations             | Only when asks.lists is "YES", read the engineer’s own projects.                                                                                 |
      | seeks    | sda-authority-transformation-port.v1 | module     | open-saved-project-request.v1 | sda-authority-transformation-port.v1 | Decide whether a project is looked for.                                                                                                          |
      | found    | ide-js                               | module     | project                       | ide-js                               | Only when seeks.on is "YES", find it among the engineer’s projects, with the repository it was imported from and the project it is a draft of.   |
      | reads    | sda-authority-transformation-port.v1 | module     | open-saved-project-request.v1 | sda-authority-transformation-port.v1 | Decide which of its files are read. Nothing is read of one just made here.                                                                       |
      | source   | run-reads                            | module     | repository                    | workbench/js/reads.js runRead        | Only when reads.source is "YES", read the repository as it was imported.                                                                         |
      | kept     | read-agent-project                   | capability | project                       | read-agent-project                   | Only when reads.kept is "YES", read every change the project keeps.                                                                              |
      | parent   | read-agent-project                   | capability | of                            | read-agent-project                   | Only when reads.parent is "YES", read every change the project it is a draft of keeps, which stand under its own.                                |
      | folds    | sda-authority-transformation-port.v1 | module     | open-saved-project-request.v1 | sda-authority-transformation-port.v1 | Decide whether its files can be put together, or what stands in the way.                                                                         |
      | folded   | sej-editor                           | module     | changes, of                   | sej-editor                           | Only when folds.on is "YES", put each kept change over the files it stands on in order, and name each file that can’t be read.                   |
      | takes    | sda-authority-transformation-port.v1 | module     | open-saved-project-request.v1 | sda-authority-transformation-port.v1 | Decide what this device still holds of the project that isn’t saved.                                                                             |
      | device   | ide-js                               | module     | over                          | ide-js                               | Only when takes.on is "YES", put what this device holds over the kept files.                                                                     |
      | holds    | sda-authority-transformation-port.v1 | module     | open-saved-project-request.v1 | sda-authority-transformation-port.v1 | Decide what the project keeps beside its code. Only a change the project keeps can name estate capabilities, a provider binding or a checkpoint. |
      | laid     | ide-js                               | module     | holds                         | ide-js                               | Only when holds.on is "YES", set the project out with what it keeps, and say what it holds.                                                      |
      | opens    | sda-authority-transformation-port.v1 | module     | open-saved-project-request.v1 | sda-authority-transformation-port.v1 | Decide what it opens as, and which application opens with it.                                                                                    |
      | restored | run-reads                            | module     | project                       | workbench/js/reads.js runRead        | Only when opens.restores is "YES", read the last transformation the project keeps for these files, when there is one.                            |
      | ended    | sda-authority-transformation-port.v1 | module     | open-saved-project-request.v1 | sda-authority-transformation-port.v1 | Say what the project opens as, what is read once it stands, or why it can’t open.                                                                |

  @scenario:list-projects @providers:ide-js,list-agent-conversations
  Scenario: Choose a project when the address names none
    Given the address names no project
    When I open Project code
    Then my projects are listed
    And when they can’t be read, the code says why

    Examples: the fixtures that prove it
      | fixture                                    |
      | The engineer’s projects are listed         |
      | The list is refused, and the code says why |

  @scenario:stand-as-kept @providers:ide-js,sej-editor,read-agent-project
  Scenario: Open a project as it was last kept
    Given the project keeps changes to its files
    When I open it
    Then each file stands with its changes, in the order they were made
    And what this device hasn’t saved yet stands over them
    And a file whose change can’t be read is named, and the others open
    And nothing runs

    Examples: the fixtures that prove it
      | fixture                                                  |
      | What this device hasn’t saved stands over the kept files |

  @scenario:stand-on-import @providers:ide-js,sej-editor,run-reads,read-agent-project
  Scenario: Open an imported repository with my changes over it
    Given I imported a repository and changed some of its files
    When I open the project
    Then the repository’s files stand with my changes over them
    And when the repository can’t be read, the code says why
    And the project is never shown without its files

    Examples: the fixtures that prove it
      | fixture                                       |
      | An imported repository opens with its changes |

  @scenario:open-just-made @providers:ide-js,sej-editor
  Scenario: Open a project the moment I make it
    Given I made a project here and it isn’t saved yet
    When it opens
    Then it stands as I made it
    And nothing is read of it

    Examples: the fixtures that prove it
      | fixture                                           |
      | A project just made here opens before it is saved |

  @scenario:open-draft @providers:ide-js,sej-editor,read-agent-project
  Scenario: Open a draft as its project
    Given I tried a change to a project as a draft
    When I open the draft
    Then it opens as its project, with the draft’s changes over what the project keeps
    And it says which project it is a draft of, with Keep and Drop beside it
    And what I change is saved in the draft alone

    Examples: the fixtures that prove it
      | fixture                           |
      | A draft of a new software project |

  @scenario:project-not-found @providers:ide-js,list-agent-conversations
  Scenario: Be told when a project isn’t among mine
    Given the address names a project my list doesn’t hold
    When I open it
    Then the page says it isn’t among my projects
    And my projects are listed below

    Examples: the fixtures that prove it
      | fixture                                           |
      | The address names a project the list doesn’t hold |

  @scenario:changes-unread @providers:ide-js,read-agent-project
  Scenario: See why a project’s changes couldn’t be read
    Given the API refuses the project’s changes, or answers with another project’s
    When I open the project
    Then the page names the project and the code
    And the project is never shown as one with no changes

    Examples: the fixtures that prove it
      | fixture                               |
      | The API refuses the project’s changes |

  @scenario:open-in-build @providers:ide-js,sej-editor,read-agent-project
  Scenario: Open a built project in Build
    Given the project keeps Build’s manifest
    When I open it
    Then Build opens with the feature, circuits and tests it keeps
    And one that keeps only its name opens ready for its first feature

    Examples: the fixtures that prove it
      | fixture                                           |
      | A built project opens in Build                    |
      | A project that keeps only its name opens in Build |

  @scenario:open-own-language @providers:ide-js,sej-editor,read-agent-project
  Scenario: Open a project in its own language
    Given the project was started in Java, C#, Node or Python
    When I open it
    Then the code workspace opens on its main file
    And what I typed and hadn’t saved stands in its file, marked unsaved
    And no transformation is looked for

  @scenario:open-converted @providers:ide-js,sej-editor,read-agent-project
  Scenario: Open the estate capabilities a project keeps
    Given the project keeps estate capabilities
    When I open it
    Then their circuits open for me to read and debug
    And one that also keeps Build’s manifest opens in Build, with the capabilities one press away
    And capabilities the project only names are read from the estate once it stands

    Examples: the fixtures that prove it
      | fixture                                                      |
      | Estate capabilities the project keeps open to read           |
      | Capabilities the project only names are read from the estate |
      | Build opens with the estate capabilities beside it           |

  @scenario:open-run-application @providers:ide-js,sej-editor,read-agent-project
  Scenario: Open the application made from a run
    Given the project was made from a run with a user interface
    When I open it
    Then the run’s application opens beside Build
    And once I write a feature of my own, the application waits until my page is assembled
    And the fixtures the run recorded are read once the project stands

    Examples: the fixtures that prove it
      | fixture                                  |
      | The run’s application opens beside Build |

  @scenario:open-last-transformation @providers:ide-js,run-reads
  Scenario: Open the last transformation of these files
    Given Transform finished on the files as they stand
    When I open the project
    Then the transformed circuits stand
    And when that run can’t be read, the project opens and says why

    Examples: the fixtures that prove it
      | fixture                                                      |
      | The last transformation opens                                |
      | The last transformation can’t be read, and the page says why |

  @scenario:open-saved-feature @providers:ide-js
  Scenario: Open the feature Transform saved
    Given Transform saved a feature and hasn’t finished
    When I open the project
    Then the feature opens beside the repository’s files
    And when it can’t be read, the project opens and says why

    Examples: the fixtures that prove it
      | fixture                           |
      | The feature Transform saved opens |

  @scenario:not-laid-out @providers:ide-js
  Scenario: See why a project couldn’t be set out
    Given the project was read and couldn’t be set out
    When I open it
    Then the code says why
    And what was saved in the project is safe

    #@map stands.asked = {contractId:"open-saved-project-request.v1",project:project}
    #@rule asks = {lists:if(and(equals(type(stands.code),"null"),equals(stands.listed,"NO"),equals(equals(stands.made,"NEW"),false)),"YES","NO")}
    #@map listed.project = project
    #@rule seeks.stopped = find([stands.code,listed.code],x,equals(type(x),"string"))
    #@rule seeks = {stopped:stopped,on:if(and(equals(type(stopped),"null"),equals(type(project),"string")),"YES","NO")}
    #@map found.project = project
    #@rule reads.known = and(equals(type(found.code),"null"),equals(found.known,"YES"))
    #@rule reads = {source:if(and(known,equals(type(found.repository),"string")),"YES","NO"),kept:if(and(known,equals(equals(stands.made,"NEW"),false)),"YES","NO"),parent:if(and(known,equals(type(found.draftOf),"string")),"YES","NO")}
    #@map source.repository = found.repository
    #@map kept.project = project
    #@map parent.of = found.draftOf
    #@rule folds.stopped = find([seeks.stopped,found.code,source.code,kept.code,parent.code],x,equals(type(x),"string"))
    #@rule folds = {stopped:stopped,on:if(and(equals(type(stopped),"null"),equals(found.known,"YES")),"YES","NO")}
    #@map folded.changes = reads.kept
    #@map folded.of = reads.parent
    #@rule takes.stopped = find([folds.stopped,folded.code],x,equals(type(x),"string"))
    #@rule takes = {stopped:stopped,on:if(and(equals(type(stopped),"null"),equals(folds.on,"YES")),"YES","NO"),over:if(and(equals(folded.changed,0),equals(length(if(equals(type(folded.unread),"array"),folded.unread,[])),0),equals(folded.waiting,0)),"EVERY FILE THIS DEVICE KEPT","THE CHANGES NOT SAVED YET")}
    #@map device.over = takes.over
    #@rule holds.stopped = find([takes.stopped,device.code],x,equals(type(x),"string"))
    #@rule holds = {stopped:stopped,on:if(and(equals(type(stopped),"null"),equals(takes.on,"YES")),"YES","NO"),estate:if(and(equals(type(found.repository),"null"),equals(equals(folded.manifest,"DECLARED"),false),equals(folded.estate,"YES")),"YES","NO"),build:if(equals(device.manifest,"BUILD"),"YES","NO"),language:if(equals(device.manifest,"LANGUAGE"),"YES","NO"),binding:if(equals(folded.binding,"YES"),"YES","NO"),checkpoint:if(equals(folded.checkpoint,"YES"),"YES","NO"),page:if(equals(folded.page,"YES"),"YES","NO"),feature:if(and(equals(folded.binding,"YES"),equals(folded.feature,"YES")),"YES","NO")}
    #@map laid.holds = {estate:holds.estate,build:holds.build,binding:holds.binding,checkpoint:holds.checkpoint,page:holds.page,feature:holds.feature}
    #@rule opens.application = if(and(equals(holds.estate,"YES"),equals(holds.build,"YES"),equals(laid.interface,"ui"),equals(laid.run,"YES")),if(and(equals(laid.experience,"YES"),or(equals(laid.wrote,"NO"),equals(laid.assembled,"page"))),"THE RUN",if(equals(laid.component,"YES"),"THE COMPONENT",null)),null)
    #@rule opens = {stopped:find([holds.stopped,laid.code],x,equals(type(x),"string")),as:if(equals(holds.estate,"YES"),if(equals(holds.build,"YES"),"BUILD BESIDE THE ESTATE","THE ESTATE"),if(equals(holds.build,"YES"),"BUILD",if(equals(holds.language,"YES"),"ITS OWN LANGUAGE","ITS CODE"))),application:application,restores:if(and(equals(holds.on,"YES"),equals(type(laid.code),"null"),equals(holds.estate,"NO"),equals(holds.language,"NO")),"YES","NO")}
    #@map restored.project = project
    #@rule ended.status = if(equals(type(holds.stopped),"string"),"UNREAD",if(equals(type(laid.code),"string"),"NOT_LAID_OUT",if(equals(type(project),"null"),"LISTED",if(equals(found.known,"YES"),"OPENED","NOT_FOUND"))))
    #@rule ended.lacks = if(equals(type(restored.code),"string"),{what:"THE LAST TRANSFORMATION",code:restored.code},if(and(equals(type(laid.featureCode),"string"),equals(equals(restored.found,"YES"),false)),{what:"THE SAVED FEATURE",code:laid.featureCode},null))
    #@rule ended.as = if(equals(status,"OPENED"),if(equals(restored.found,"YES"),"THE LAST TRANSFORMATION",if(equals(laid.featureRead,"YES"),"THE SAVED FEATURE",opens.as)),null)
    #@rule ended = {contractId:"saved-project.v1",status:status,project:project,as:as,application:if(equals(status,"OPENED"),opens.application,null),then:if(equals(status,"OPENED"),if(equals(holds.estate,"YES"),if(equals(laid.converted,"NO"),"THE ESTATE",if(equals(laid.run,"YES"),"THE RUN’S FIXTURES",null)),"THE PUBLISHED COMMANDS"),null),unread:if(equals(type(folded.unread),"array"),folded.unread,[]),lacks:if(equals(status,"OPENED"),lacks,null),code:if(equals(status,"NOT_FOUND"),"PROJECT_NOT_FOUND",find([holds.stopped,laid.code],x,equals(type(x),"string")))}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","project","as","application","then","unread","lacks","code"],"properties":{"contractId":{"const":"saved-project.v1"},"status":{"type":"string","enum":["OPENED","LISTED","NOT_FOUND","UNREAD","NOT_LAID_OUT"],"description":"OPENED: The project stands with what it keeps. LISTED: No project is named, and the engineer’s projects are listed. NOT_FOUND: The engineer’s list doesn’t hold the project. UNREAD: A read was refused, went unanswered or broke its contract. NOT_LAID_OUT: The project was read and couldn’t be set out."},"project":{"type":["string","null"],"maxLength":120,"description":"The project the address names; null for the list of projects."},"as":{"type":["string","null"],"enum":["ITS CODE","ITS OWN LANGUAGE","BUILD","THE ESTATE","BUILD BESIDE THE ESTATE","THE LAST TRANSFORMATION","THE SAVED FEATURE",null],"description":"What it opens as; null when it doesn’t open."},"application":{"type":["string","null"],"enum":["THE RUN","THE COMPONENT",null],"description":"The application that opens with it: the run’s, or the component page made from it."},"then":{"type":["string","null"],"enum":["THE ESTATE","THE RUN’S FIXTURES","THE PUBLISHED COMMANDS",null],"description":"What is read once it stands."},"unread":{"type":"array","uniqueItems":true,"items":{"type":"string","minLength":1},"description":"Each file whose kept change can’t be read."},"lacks":{"type":["object","null"],"additionalProperties":false,"required":["what","code"],"properties":{"what":{"type":"string","enum":["THE LAST TRANSFORMATION","THE SAVED FEATURE"]},"code":{"type":"string","minLength":1}},"description":"What it keeps that couldn’t be read as it opened, and why; null otherwise."},"code":{"type":["string","null"],"minLength":1,"description":"Why it doesn’t open; null when it does."}}}
    #@case {"label":"The engineer’s projects are listed","given":{"project":null},"answers":{"stands":{"code":null,"made":"NO","listed":"NO"},"listed":{"code":null},"found":null,"source":null,"kept":null,"folded":null,"device":null,"laid":null,"restored":null},"outcome":"LISTED","check":{"application":null,"as":null,"code":null,"lacks":null,"project":null,"status":"LISTED","then":null}}
    #@case {"label":"The list is refused, and the code says why","given":{"project":null},"answers":{"stands":{"code":null,"made":"NO","listed":"NO"},"listed":{"code":"ESTATE_UNREACHABLE"},"found":null,"source":null,"kept":null,"folded":null,"device":null,"laid":null,"restored":null},"outcome":"UNREAD","check":{"application":null,"as":null,"code":"ESTATE_UNREACHABLE","lacks":null,"project":null,"status":"UNREAD","then":null}}
    #@case {"label":"What this device hasn’t saved stands over the kept files","given":{"project":"20c15ac4-ebdc-cdc4-5f8b-5f4efdf6b0b1"},"answers":{"stands":{"code":null,"made":"NO","listed":"NO"},"listed":{"code":null},"found":{"code":null,"known":"YES","repository":null},"source":null,"kept":{"code":null},"folded":{"code":null,"changed":11,"unread":[],"waiting":3,"manifest":"BUILD","estate":"NO","binding":"NO","checkpoint":"NO","page":"NO","feature":"NO"},"device":{"code":null,"manifest":"BUILD"},"laid":{"code":null,"interface":"api","wrote":"YES","assembled":null,"featureRead":"NO","featureCode":null,"run":"NO","converted":"NO","experience":"NO","component":"NO"},"restored":{"code":null,"found":"NO"}},"outcome":"OPENED","check":{"application":null,"as":"BUILD","code":null,"lacks":null,"project":"20c15ac4-ebdc-cdc4-5f8b-5f4efdf6b0b1","status":"OPENED","then":"THE PUBLISHED COMMANDS"}}
    #@case {"label":"An imported repository opens with its changes","given":{"project":"289df7ac-01a4-1ce5-99ae-e47bf7ef7563"},"answers":{"stands":{"code":null,"made":"NO","listed":"NO"},"listed":{"code":null},"found":{"code":null,"known":"YES","repository":null},"source":null,"kept":{"code":null},"folded":{"code":null,"changed":3,"unread":[],"waiting":0,"manifest":"DECLARED","estate":"NO","binding":"NO","checkpoint":"NO","page":"NO","feature":"NO"},"device":{"code":null,"manifest":"DECLARED"},"laid":{"code":null,"interface":null,"wrote":"NO","assembled":null,"featureRead":"NO","featureCode":null,"run":"NO","converted":"NO","experience":"NO","component":"NO"},"restored":{"code":null,"found":"NO"}},"outcome":"OPENED","check":{"application":null,"as":"ITS CODE","code":null,"lacks":null,"project":"289df7ac-01a4-1ce5-99ae-e47bf7ef7563","status":"OPENED","then":"THE PUBLISHED COMMANDS"}}
    #@case {"label":"A project just made here opens before it is saved","given":{"project":"7c05b4f6-989b-2e96-4763-c845a87ec3c7"},"answers":{"stands":{"code":null,"made":"NEW","listed":"YES"},"listed":null,"found":{"code":null,"known":"YES","repository":null},"source":null,"kept":null,"folded":{"code":null,"changed":0,"unread":[],"waiting":0,"manifest":"NONE","estate":"NO","binding":"NO","checkpoint":"NO","page":"NO","feature":"NO"},"device":{"code":null,"manifest":"NONE"},"laid":{"code":null,"interface":null,"wrote":"NO","assembled":null,"featureRead":"NO","featureCode":null,"run":"NO","converted":"NO","experience":"NO","component":"NO"},"restored":{"code":null,"found":"NO"}},"outcome":"OPENED","check":{"application":null,"as":"ITS CODE","code":null,"lacks":null,"project":"7c05b4f6-989b-2e96-4763-c845a87ec3c7","status":"OPENED","then":"THE PUBLISHED COMMANDS"}}
    #@case {"label":"The address names a project the list doesn’t hold","given":{"project":"00000000-1111-2222-3333-444444444444"},"answers":{"stands":{"code":null,"made":"NO","listed":"NO"},"listed":{"code":null},"found":{"code":null,"known":"NO","repository":null},"source":null,"kept":null,"folded":null,"device":null,"laid":null,"restored":null},"outcome":"NOT_FOUND","check":{"application":null,"as":null,"code":"PROJECT_NOT_FOUND","lacks":null,"project":"00000000-1111-2222-3333-444444444444","status":"NOT_FOUND","then":null}}
    #@case {"label":"The API refuses the project’s changes","given":{"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc"},"answers":{"stands":{"code":null,"made":"NO","listed":"NO"},"listed":{"code":null},"found":{"code":null,"known":"YES","repository":null},"source":null,"kept":{"code":"ESTATE_UNREACHABLE"},"folded":null,"device":null,"laid":null,"restored":null},"outcome":"UNREAD","check":{"application":null,"as":null,"code":"ESTATE_UNREACHABLE","lacks":null,"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","status":"UNREAD","then":null}}
    #@case {"label":"A built project opens in Build","given":{"project":"d216a021-544d-8359-2853-07957657de81"},"answers":{"stands":{"code":null,"made":"NO","listed":"NO"},"listed":{"code":null},"found":{"code":null,"known":"YES","repository":null},"source":null,"kept":{"code":null},"folded":{"code":null,"changed":9,"unread":[],"waiting":0,"manifest":"BUILD","estate":"NO","binding":"NO","checkpoint":"NO","page":"NO","feature":"NO"},"device":{"code":null,"manifest":"BUILD"},"laid":{"code":null,"interface":"api","wrote":"YES","assembled":null,"featureRead":"NO","featureCode":null,"run":"NO","converted":"NO","experience":"NO","component":"NO"},"restored":{"code":null,"found":"NO"}},"outcome":"OPENED","check":{"application":null,"as":"BUILD","code":null,"lacks":null,"project":"d216a021-544d-8359-2853-07957657de81","status":"OPENED","then":"THE PUBLISHED COMMANDS"}}
    #@case {"label":"A project that keeps only its name opens in Build","given":{"project":"45ae1c57-646e-03e0-f683-9e305bf1f3f1"},"answers":{"stands":{"code":null,"made":"NO","listed":"NO"},"listed":{"code":null},"found":{"code":null,"known":"YES","repository":null},"source":null,"kept":{"code":null},"folded":{"code":null,"changed":7,"unread":[],"waiting":0,"manifest":"BUILD","estate":"NO","binding":"NO","checkpoint":"NO","page":"NO","feature":"NO"},"device":{"code":null,"manifest":"BUILD"},"laid":{"code":null,"interface":"api","wrote":"NO","assembled":null,"featureRead":"NO","featureCode":null,"run":"NO","converted":"NO","experience":"NO","component":"NO"},"restored":{"code":null,"found":"NO"}},"outcome":"OPENED","check":{"application":null,"as":"BUILD","code":null,"lacks":null,"project":"45ae1c57-646e-03e0-f683-9e305bf1f3f1","status":"OPENED","then":"THE PUBLISHED COMMANDS"}}
    #@case {"label":"Estate capabilities the project keeps open to read","given":{"project":"ff8b793c-3fe9-8b3c-3d4b-fd6e963ab55b"},"answers":{"stands":{"code":null,"made":"NO","listed":"NO"},"listed":{"code":null},"found":{"code":null,"known":"YES","repository":null},"source":null,"kept":{"code":null},"folded":{"code":null,"changed":3,"unread":[],"waiting":0,"manifest":"NONE","estate":"YES","binding":"NO","checkpoint":"NO","page":"NO","feature":"NO"},"device":{"code":null,"manifest":"NONE"},"laid":{"code":null,"interface":null,"wrote":"NO","assembled":null,"featureRead":"NO","featureCode":null,"run":"NO","converted":"YES","experience":"NO","component":"NO"},"restored":null},"outcome":"OPENED","check":{"application":null,"as":"THE ESTATE","code":null,"lacks":null,"project":"ff8b793c-3fe9-8b3c-3d4b-fd6e963ab55b","status":"OPENED","then":null}}
    #@case {"label":"Capabilities the project only names are read from the estate","given":{"project":"99e43376-c846-1884-e623-f21b904bfffc"},"answers":{"stands":{"code":null,"made":"NO","listed":"NO"},"listed":{"code":null},"found":{"code":null,"known":"YES","repository":null},"source":null,"kept":{"code":null},"folded":{"code":null,"changed":1,"unread":[],"waiting":0,"manifest":"NONE","estate":"YES","binding":"NO","checkpoint":"NO","page":"NO","feature":"NO"},"device":{"code":null,"manifest":"NONE"},"laid":{"code":null,"interface":null,"wrote":"NO","assembled":null,"featureRead":"NO","featureCode":null,"run":"NO","converted":"NO","experience":"NO","component":"NO"},"restored":null},"outcome":"OPENED","check":{"application":null,"as":"THE ESTATE","code":null,"lacks":null,"project":"99e43376-c846-1884-e623-f21b904bfffc","status":"OPENED","then":"THE ESTATE"}}
    #@case {"label":"Build opens with the estate capabilities beside it","given":{"project":"0840ef40-0555-92d8-f457-428e88b25df1"},"answers":{"stands":{"code":null,"made":"NO","listed":"NO"},"listed":{"code":null},"found":{"code":null,"known":"YES","repository":null},"source":null,"kept":{"code":null},"folded":{"code":null,"changed":36,"unread":[],"waiting":0,"manifest":"BUILD","estate":"YES","binding":"NO","checkpoint":"NO","page":"NO","feature":"NO"},"device":{"code":null,"manifest":"BUILD"},"laid":{"code":null,"interface":"api","wrote":"NO","assembled":null,"featureRead":"NO","featureCode":null,"run":"YES","converted":"YES","experience":"YES","component":"YES"},"restored":null},"outcome":"OPENED","check":{"application":null,"as":"BUILD BESIDE THE ESTATE","code":null,"lacks":null,"project":"0840ef40-0555-92d8-f457-428e88b25df1","status":"OPENED","then":"THE RUN’S FIXTURES"}}
    #@case {"label":"The run’s application opens beside Build","given":{"project":"138552b2-e010-7880-5bb3-c7e81f0039de"},"answers":{"stands":{"code":null,"made":"NO","listed":"NO"},"listed":{"code":null},"found":{"code":null,"known":"YES","repository":null},"source":null,"kept":{"code":null},"folded":{"code":null,"changed":30,"unread":[],"waiting":0,"manifest":"BUILD","estate":"YES","binding":"NO","checkpoint":"NO","page":"NO","feature":"NO"},"device":{"code":null,"manifest":"BUILD"},"laid":{"code":null,"interface":"ui","wrote":"NO","assembled":null,"featureRead":"NO","featureCode":null,"run":"YES","converted":"YES","experience":"YES","component":"YES"},"restored":null},"outcome":"OPENED","check":{"application":"THE RUN","as":"BUILD BESIDE THE ESTATE","code":null,"lacks":null,"project":"138552b2-e010-7880-5bb3-c7e81f0039de","status":"OPENED","then":"THE RUN’S FIXTURES"}}
    #@case {"label":"The last transformation opens","given":{"project":"b7316ad7-5f76-ef1d-ec28-af5bac55b870"},"answers":{"stands":{"code":null,"made":"NO","listed":"NO"},"listed":{"code":null},"found":{"code":null,"known":"YES","repository":null},"source":null,"kept":{"code":null},"folded":{"code":null,"changed":20,"unread":[],"waiting":0,"manifest":"DECLARED","estate":"NO","binding":"YES","checkpoint":"YES","page":"NO","feature":"YES"},"device":{"code":null,"manifest":"DECLARED"},"laid":{"code":null,"interface":null,"wrote":"NO","assembled":null,"featureRead":"YES","featureCode":null,"run":"NO","converted":"NO","experience":"NO","component":"NO"},"restored":{"code":null,"found":"YES"}},"outcome":"OPENED","check":{"application":null,"as":"THE LAST TRANSFORMATION","code":null,"lacks":null,"project":"b7316ad7-5f76-ef1d-ec28-af5bac55b870","status":"OPENED","then":"THE PUBLISHED COMMANDS"}}
    #@case {"label":"The last transformation can’t be read, and the page says why","given":{"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc"},"answers":{"stands":{"code":null,"made":"NO","listed":"NO"},"listed":{"code":null},"found":{"code":null,"known":"YES","repository":null},"source":null,"kept":{"code":null},"folded":{"code":null,"changed":26,"unread":[],"waiting":0,"manifest":"DECLARED","estate":"NO","binding":"YES","checkpoint":"YES","page":"NO","feature":"YES"},"device":{"code":null,"manifest":"DECLARED"},"laid":{"code":null,"interface":null,"wrote":"NO","assembled":null,"featureRead":"YES","featureCode":null,"run":"NO","converted":"NO","experience":"NO","component":"NO"},"restored":{"code":"ESTATE_UNREACHABLE"}},"outcome":"OPENED","check":{"application":null,"as":"THE SAVED FEATURE","code":null,"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","status":"OPENED","then":"THE PUBLISHED COMMANDS"}}
    #@case {"label":"The feature Transform saved opens","given":{"project":"5f8483d0-8ee8-715c-8c84-7f5fffed3857"},"answers":{"stands":{"code":null,"made":"NO","listed":"NO"},"listed":{"code":null},"found":{"code":null,"known":"YES","repository":null},"source":null,"kept":{"code":null},"folded":{"code":null,"changed":87,"unread":[],"waiting":0,"manifest":"DECLARED","estate":"NO","binding":"YES","checkpoint":"YES","page":"NO","feature":"YES"},"device":{"code":null,"manifest":"DECLARED"},"laid":{"code":null,"interface":null,"wrote":"NO","assembled":null,"featureRead":"YES","featureCode":null,"run":"NO","converted":"NO","experience":"NO","component":"NO"},"restored":{"code":null,"found":"NO"}},"outcome":"OPENED","check":{"application":null,"as":"THE SAVED FEATURE","code":null,"lacks":null,"project":"5f8483d0-8ee8-715c-8c84-7f5fffed3857","status":"OPENED","then":"THE PUBLISHED COMMANDS"}}
    #@case {"label":"A draft of a new software project","given":{"project":"3bd140b9-b641-4943-a9ac-ce058a6c1747"},"answers":{"stands":{"code":null,"made":"NO","listed":"YES"},"listed":null,"found":{"code":null,"known":"YES","repository":null,"draftOf":"d216a021-544d-8359-2853-07957657de81"},"source":null,"kept":{"code":null},"parent":{"code":null},"folded":{"code":null,"changed":11,"unread":[],"waiting":0,"manifest":"BUILD","estate":"NO","binding":"NO","checkpoint":"NO","page":"NO","feature":"NO"},"device":{"code":null,"manifest":"BUILD"},"laid":{"code":null,"interface":"api","wrote":"YES","assembled":null,"featureRead":"NO","featureCode":null,"run":"NO","converted":"NO","experience":"NO","component":"NO"},"restored":{"code":null,"found":"NO"}},"outcome":"OPENED","check":{"application":null,"as":"BUILD","code":null,"lacks":null,"project":"3bd140b9-b641-4943-a9ac-ce058a6c1747","status":"OPENED","then":"THE PUBLISHED COMMANDS"}}
