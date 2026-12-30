@capability:try-draft.v1
Feature: Try a change as a draft
  As an engineer
  I want to try a change to a project beside it, then keep it or drop it
  So that I never copy a project to try something, and my list holds one project for one piece of work.

  A draft is its project with changes of its own. It opens with everything the project keeps, and stands inside it in the list. Keeping it writes its changes into the project. Dropping it leaves the project as it was. Either way the draft is archived, so what was tried can still be read.

  Background:
    Given the input try-draft-request.v1
      | field   | type   | what it is                                                            | schema                                                             |
      | press   | string | What the engineer pressed.                                            | {"type":"string","enum":["try","keep","replace","drop","restore"]} |
      | project | string | The project a draft is tried on, or the draft pressed for, by its ID. | {"type":"string","minLength":1,"maxLength":120}                    |
    When the engineer tries a draft, keeps it, drops it or takes the drop back
    Then it ends at one of its outcomes in tried-draft.v1
      | outcome | classification | what it means                                                                                                   | decided by                |
      | TRYING  | success        | The draft stands open, with everything its project keeps.                                                       | ended.status is "TRYING"  |
      | KEPT    | success        | The project holds what the draft changed, and the draft is archived.                                            | ended.status is "KEPT"    |
      | DROPPED | success        | The project is as it was, and the draft is archived.                                                            | ended.status is "DROPPED" |
      | MOVED   | failure        | The project changed after the draft was started. Name the files that would be replaced, and write none of them. | ended.status is "MOVED"   |
      | WAITING | failure        | What the engineer said of the projects couldn’t be read. Say so, and send nothing.                              | ended.status is "WAITING" |
      | REFUSED | failure        | It couldn’t be done. Say why, and leave the draft open.                                                         | ended.status is "REFUSED" |
    And it calls its providers
      | step     | provider                             | kind       | takes                            | spec                                 | what it is asked for                                                                                                                          |
      | stands   | ide-js                               | module     | asked                            | ide-js                               | Check the request against its contract, let what is being saved finish, and say what stands: the draft, its project and the files it changed. |
      | begin    | sda-authority-transformation-port.v1 | module     | try-draft-request.v1             | sda-authority-transformation-port.v1 | Decide whether a draft is made, kept, dropped or brought back, or what stands in the way.                                                     |
      | parent   | read-agent-project                   | capability | of                               | read-agent-project                   | Only when begin.reads is "YES", read the project as it stands now, and say whether it changed after the draft was started.                    |
      | settles  | sda-authority-transformation-port.v1 | module     | try-draft-request.v1             | sda-authority-transformation-port.v1 | Decide whether the draft’s files are written into the project.                                                                                |
      | write    | send-agent-message                   | capability | into, files                      | send-agent-message                   | Only when settles.writes is "YES", save the files the draft changed in the project, and read each of them back.                               |
      | asks     | sda-authority-transformation-port.v1 | module     | try-draft-request.v1             | sda-authority-transformation-port.v1 | Decide whether a draft is made, put away or brought back.                                                                                     |
      | arranged | arrange-agent-conversation           | capability | project                          | arrange-agent-conversation           | Only when asks.makes is "YES", start making the draft, and answer its ID as soon as identity gives it one.                                    |
      | notes    | sda-authority-transformation-port.v1 | module     | try-draft-request.v1             | sda-authority-transformation-port.v1 | Decide what is kept with the engineer’s list: whose draft it is, or that it is put away or brought back.                                      |
      | noted    | keep-project-list                    | capability | projects, change                 | keep-project-list                    | Only when notes.on is "YES", keep it with the list, and wait until a new draft is made.                                                       |
      | came     | sda-authority-transformation-port.v1 | module     | try-draft-request.v1             | sda-authority-transformation-port.v1 | Decide what opens, and what Undo would send.                                                                                                  |
      | shown    | ide-js                               | module     | opens, status, undo, code, files | ide-js                               | Open the draft or its project, or say in the draft what stands in the way.                                                                    |
      | ended    | sda-authority-transformation-port.v1 | module     | try-draft-request.v1             | sda-authority-transformation-port.v1 | Say what the press came to.                                                                                                                   |

  @scenario:try-draft @providers:ide-js,arrange-agent-conversation,keep-project-list
  Scenario: Try a change without touching the project
    Given I have a project open
    When I press Try in a draft
    Then a draft opens with everything the project keeps
    And what I change there is saved in the draft
    And the project stays as it was

    Examples: the fixtures that prove it
      | fixture                             |
      | A project’s draft is made and opens |
      | A project’s draft is made and opens |

  @scenario:keep-draft @providers:ide-js,read-agent-project,send-agent-message,keep-project-list
  Scenario: Keep a draft that worked
    Given a draft changed some of its project’s files
    When I press Keep
    Then the project holds those files as the draft has them
    And the project opens, and says how many files it took
    And the draft stands in Archived

    Examples: the fixtures that prove it
      | fixture                               |
      | Two changed files go into the project |
      | A draft that changed nothing          |
      | Two changed files go into the project |
      | A draft that changed nothing          |

  @scenario:drop-draft @providers:ide-js,keep-project-list
  Scenario: Drop a draft that didn’t
    Given a draft I no longer want
    When I press Drop
    Then the project opens as it was
    And the draft stands in Archived
    And Undo stands beside what is said

    Examples: the fixtures that prove it
      | fixture                              |
      | A draft is archived with its changes |
      | A draft is archived with its changes |

  @scenario:take-back-drop @providers:ide-js,keep-project-list
  Scenario: Take back a dropped draft
    Given I just dropped a draft
    When I press Undo
    Then the draft opens again with its changes

    Examples: the fixtures that prove it
      | fixture                     |
      | A dropped draft opens again |
      | A dropped draft opens again |

  @scenario:project-moved-on @providers:ide-js,read-agent-project
  Scenario: Be asked before newer work is replaced
    Given the project changed after its draft was started
    When I press Keep
    Then the files that would be replaced are named, and none is written
    And one press keeps the draft’s version of them

    Examples: the fixtures that prove it
      | fixture                             |
      | The project was changed since       |
      | One press keeps the draft’s version |
      | The project was changed since       |
      | One press keeps the draft’s version |

  @scenario:drafts-unread @providers:ide-js
  Scenario: Be told when a draft can’t be tried just now
    Given what I said of my projects couldn’t be read
    When I look at Try in a draft
    Then it stays unlit and says so
    And nothing is sent

    Examples: the fixtures that prove it
      | fixture                           |
      | A list whose changes weren’t read |
      | A list whose changes weren’t read |

  @scenario:draft-refused @providers:ide-js,arrange-agent-conversation,keep-project-list
  Scenario: See why a draft couldn’t be made, kept or dropped
    Given the change or a save is refused
    When its answer comes back
    Then the draft or project stays open, and the code says why
    And nothing I wrote is lost

    Examples: the fixtures that prove it
      | fixture                               |
      | A drop that couldn’t reach the estate |
      | A drop that couldn’t reach the estate |

    #@map stands.asked = {contractId:"try-draft-request.v1",press:press,project:project}
    #@rule begin.tries = equals(press,"try")
    #@rule begin.keeps = or(equals(press,"keep"),equals(press,"replace"))
    #@rule begin.stopped = find([stands.code,stands.says,if(equals(stands.saved,"NO"),"CHANGES_NOT_SAVED",null),if(and(equals(tries,false),equals(type(stands.of),"null")),"NOT_A_DRAFT",null),if(and(tries,equals(type(stands.of),"string")),"ALREADY_A_DRAFT",null)],x,equals(type(x),"string"))
    #@rule begin.waits = and(equals(type(stopped),"null"),equals(stands.offered,"NO"))
    #@rule begin.goes = and(equals(type(stopped),"null"),equals(waits,false))
    #@rule begin = {stopped:stopped,waits:if(waits,"YES","NO"),goes:if(goes,"YES","NO"),files:if(and(keeps,equals(type(stands.changed),"array")),stands.changed,[]),reads:if(and(goes,keeps,equals(type(stands.changed),"array"),greater-than(length(if(equals(type(stands.changed),"array"),stands.changed,[])),0)),"YES","NO")}
    #@map parent.of = stands.of
    #@rule settles.moved = and(equals(press,"keep"),equals(begin.reads,"YES"),equals(type(parent.code),"null"),equals(parent.moved,"YES"))
    #@rule settles = {moved:if(moved,"YES","NO"),stopped:find([begin.stopped,parent.code],x,equals(type(x),"string")),writes:if(and(equals(begin.reads,"YES"),equals(type(parent.code),"null"),equals(moved,false)),"YES","NO")}
    #@map write.into = stands.of
    #@map write.files = begin.files
    #@rule asks.stopped = find([settles.stopped,write.code,if(and(equals(settles.writes,"YES"),equals(equals(write.kept,"YES"),false)),"NOT_KEPT",null)],x,equals(type(x),"string"))
    #@rule asks = {stopped:stopped,on:if(and(equals(begin.goes,"YES"),equals(settles.moved,"NO"),equals(type(stopped),"null")),"YES","NO"),makes:if(and(equals(press,"try"),equals(begin.goes,"YES"),equals(type(stopped),"null")),"YES","NO")}
    #@map arranged.project = {name:stands.draft.name,color:stands.draft.color}
    #@rule notes.made = and(equals(type(arranged.code),"null"),equals(type(arranged.project),"string"))
    #@rule notes = {on:if(and(equals(asks.on,"YES"),or(equals(asks.makes,"NO"),made)),"YES","NO"),projects:if(equals(press,"try"),if(made,[arranged.project],[]),[project]),change:if(equals(press,"try"),stands.draft.says,{archived:equals(equals(press,"restore"),false)})}
    #@map noted.projects = notes.projects
    #@map noted.change = notes.change
    #@rule came.done = and(equals(notes.on,"YES"),equals(type(noted.code),"null"),equals(noted.status,"KEPT"))
    #@rule came.code = find([asks.stopped,arranged.code,noted.code,if(and(equals(asks.on,"YES"),equals(done,false)),"NOT_KEPT",null)],x,equals(type(x),"string"))
    #@rule came.status = if(equals(type(code),"string"),"REFUSED",if(equals(begin.waits,"YES"),"WAITING",if(equals(settles.moved,"YES"),"MOVED",if(or(equals(press,"try"),equals(press,"restore")),"TRYING",if(equals(press,"drop"),"DROPPED","KEPT")))))
    #@rule came = {status:status,code:code,opens:if(done,if(equals(press,"try"),arranged.project,if(equals(press,"restore"),project,stands.of)),null),undo:if(and(done,equals(press,"drop")),{press:"restore",project:project},null)}
    #@map shown.opens = came.opens
    #@map shown.status = came.status
    #@map shown.undo = came.undo
    #@map shown.code = came.code
    #@map shown.files = begin.files
    #@rule ended = {contractId:"tried-draft.v1",status:came.status,press:press,opens:came.opens,files:begin.files,undo:came.undo,code:came.code}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","press","opens","files","undo","code"],"properties":{"contractId":{"const":"tried-draft.v1"},"status":{"type":"string","enum":["TRYING","KEPT","DROPPED","MOVED","WAITING","REFUSED"]},"press":{"type":"string","enum":["try","keep","replace","drop","restore"]},"opens":{"type":["string","null"]},"files":{"type":"array","items":{"type":"string"}},"undo":{"type":["object","null"]},"code":{"type":["string","null"]}}}
    #@case {"label":"A project’s draft is made and opens","given":{"press":"try","project":"d216a021-544d-8359-2853-07957657de81"},"answers":{"stands":{"code":null,"says":null,"offered":"YES","saved":"YES","of":null,"changed":[],"draft":{"name":"Draft 2","color":"gold","says":{"source":"sha256:f294551ae0d0f2b6cee3edcdd9ad9d5310ad3188494584e7d70c99bc5ed1327f","purpose":"test","maker":"person","draftOf":"d216a021-544d-8359-2853-07957657de81"}}},"parent":null,"write":null,"arranged":{"code":null,"project":"9fb64252-bd5e-c4f3-96c5-f39c26848734"},"noted":{"status":"KEPT","code":null},"shown":null},"outcome":"TRYING","check":{"code":null,"opens":"9fb64252-bd5e-c4f3-96c5-f39c26848734","press":"try","status":"TRYING","undo":null}}
    #@case {"label":"Two changed files go into the project","given":{"press":"keep","project":"9fb64252-bd5e-c4f3-96c5-f39c26848734"},"answers":{"stands":{"code":null,"says":null,"offered":"YES","saved":"YES","of":"d216a021-544d-8359-2853-07957657de81","changed":["features/check-saved-project.feature","project.json"],"draft":{"name":"Draft 1","color":"gold","says":{"source":"sha256:5bd5fd03d98663260bac9fa820d0ff0521f48717e5e9291b83bea412dab20bee","purpose":"test","maker":"person","draftOf":"9fb64252-bd5e-c4f3-96c5-f39c26848734"}}},"parent":{"code":null,"moved":"NO"},"write":{"code":null,"kept":"YES"},"arranged":null,"noted":{"status":"KEPT","code":null},"shown":null},"outcome":"KEPT","check":{"code":null,"opens":"d216a021-544d-8359-2853-07957657de81","press":"keep","status":"KEPT","undo":null}}
    #@case {"label":"A draft that changed nothing","given":{"press":"keep","project":"9fb64252-bd5e-c4f3-96c5-f39c26848734"},"answers":{"stands":{"code":null,"says":null,"offered":"YES","saved":"YES","of":"d216a021-544d-8359-2853-07957657de81","changed":[],"draft":{"name":"Draft 1","color":"gold","says":{"source":"sha256:5bd5fd03d98663260bac9fa820d0ff0521f48717e5e9291b83bea412dab20bee","purpose":"test","maker":"person","draftOf":"9fb64252-bd5e-c4f3-96c5-f39c26848734"}}},"parent":null,"write":null,"arranged":null,"noted":{"status":"KEPT","code":null},"shown":null},"outcome":"KEPT","check":{"code":null,"opens":"d216a021-544d-8359-2853-07957657de81","press":"keep","status":"KEPT","undo":null}}
    #@case {"label":"A draft is archived with its changes","given":{"press":"drop","project":"d563ef90-8c9f-dbca-cc98-016fcedf2daa"},"answers":{"stands":{"code":null,"says":null,"offered":"YES","saved":"YES","of":"d216a021-544d-8359-2853-07957657de81","changed":[],"draft":{"name":"Draft 1","color":"gold","says":{"source":"sha256:f294551ae0d0f2b6cee3edcdd9ad9d5310ad3188494584e7d70c99bc5ed1327f","purpose":"test","maker":"person","draftOf":"d563ef90-8c9f-dbca-cc98-016fcedf2daa"}}},"parent":null,"write":null,"arranged":null,"noted":{"status":"KEPT","code":null},"shown":null},"outcome":"DROPPED","check":{"code":null,"opens":"d216a021-544d-8359-2853-07957657de81","press":"drop","status":"DROPPED"}}
    #@case {"label":"A dropped draft opens again","given":{"press":"restore","project":"d563ef90-8c9f-dbca-cc98-016fcedf2daa"},"answers":{"stands":{"code":null,"says":null,"offered":"YES","saved":"YES","of":"d216a021-544d-8359-2853-07957657de81","changed":[],"draft":{"name":"Draft 4","color":"gold","says":{"source":"sha256:f294551ae0d0f2b6cee3edcdd9ad9d5310ad3188494584e7d70c99bc5ed1327f","purpose":"test","maker":"person","draftOf":"d216a021-544d-8359-2853-07957657de81"}}},"parent":null,"write":null,"arranged":null,"noted":{"status":"KEPT","code":null},"shown":null},"outcome":"TRYING","check":{"code":null,"opens":"d563ef90-8c9f-dbca-cc98-016fcedf2daa","press":"restore","status":"TRYING","undo":null}}
    #@case {"label":"The project was changed since","given":{"press":"keep","project":"d563ef90-8c9f-dbca-cc98-016fcedf2daa"},"answers":{"stands":{"code":null,"says":null,"offered":"YES","saved":"YES","of":"d216a021-544d-8359-2853-07957657de81","changed":["features/check-saved-project.feature","project.json"],"draft":{"name":"Draft 1","color":"gold","says":{"source":"sha256:f294551ae0d0f2b6cee3edcdd9ad9d5310ad3188494584e7d70c99bc5ed1327f","purpose":"test","maker":"person","draftOf":"d563ef90-8c9f-dbca-cc98-016fcedf2daa"}}},"parent":{"code":null,"moved":"YES"},"write":null,"arranged":null,"noted":null,"shown":null},"outcome":"MOVED","check":{"code":null,"opens":null,"press":"keep","status":"MOVED","undo":null}}
    #@case {"label":"One press keeps the draft’s version","given":{"press":"replace","project":"d563ef90-8c9f-dbca-cc98-016fcedf2daa"},"answers":{"stands":{"code":null,"says":null,"offered":"YES","saved":"YES","of":"d216a021-544d-8359-2853-07957657de81","changed":["features/check-saved-project.feature","project.json"],"draft":{"name":"Draft 1","color":"gold","says":{"source":"sha256:f294551ae0d0f2b6cee3edcdd9ad9d5310ad3188494584e7d70c99bc5ed1327f","purpose":"test","maker":"person","draftOf":"d563ef90-8c9f-dbca-cc98-016fcedf2daa"}}},"parent":{"code":null,"moved":"YES"},"write":{"code":null,"kept":"YES"},"arranged":null,"noted":{"status":"KEPT","code":null},"shown":null},"outcome":"KEPT","check":{"code":null,"opens":"d216a021-544d-8359-2853-07957657de81","press":"replace","status":"KEPT","undo":null}}
    #@case {"label":"A list whose changes weren’t read","given":{"press":"try","project":"d216a021-544d-8359-2853-07957657de81"},"answers":{"stands":{"code":null,"says":null,"offered":"NO","saved":"YES","of":null,"changed":[],"draft":{"name":"Draft 2","color":"gold","says":{"source":"sha256:f294551ae0d0f2b6cee3edcdd9ad9d5310ad3188494584e7d70c99bc5ed1327f","purpose":"test","maker":"person","draftOf":"d216a021-544d-8359-2853-07957657de81"}}},"parent":null,"write":null,"arranged":null,"noted":null,"shown":null},"outcome":"WAITING","check":{"code":null,"opens":null,"press":"try","status":"WAITING","undo":null}}
    #@case {"label":"A drop that couldn’t reach the estate","given":{"press":"drop","project":"d563ef90-8c9f-dbca-cc98-016fcedf2daa"},"answers":{"stands":{"code":null,"says":null,"offered":"YES","saved":"YES","of":"d216a021-544d-8359-2853-07957657de81","changed":[],"draft":{"name":"Draft 1","color":"gold","says":{"source":"sha256:f294551ae0d0f2b6cee3edcdd9ad9d5310ad3188494584e7d70c99bc5ed1327f","purpose":"test","maker":"person","draftOf":"d563ef90-8c9f-dbca-cc98-016fcedf2daa"}}},"parent":null,"write":null,"arranged":null,"noted":{"status":"REFUSED","code":"API_UNREACHABLE"},"shown":null},"outcome":"REFUSED","check":{"code":"API_UNREACHABLE","opens":null,"press":"drop","status":"REFUSED","undo":null}}
