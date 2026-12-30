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
      | WAITING | failure        | The catalogue doesn’t publish drafts yet. Say so, and send nothing.                                             | ended.status is "WAITING" |
      | REFUSED | failure        | It couldn’t be done. Say why, and leave the draft open.                                                         | ended.status is "REFUSED" |
    And it calls its providers
      | step     | provider                             | kind       | takes                            | spec                                 | what it is asked for                                                                                                                          |
      | stands   | ide-js                               | module     | asked                            | ide-js                               | Check the request against its contract, let what is being saved finish, and say what stands: the draft, its project and the files it changed. |
      | begin    | sda-authority-transformation-port.v1 | module     | try-draft-request.v1             | sda-authority-transformation-port.v1 | Decide whether a draft is made, kept, dropped or brought back, or what stands in the way.                                                     |
      | parent   | read-agent-project                   | capability | of                               | read-agent-project                   | Only when begin.reads is "YES", read the project as it stands now, and say whether it changed after the draft was started.                    |
      | settles  | sda-authority-transformation-port.v1 | module     | try-draft-request.v1             | sda-authority-transformation-port.v1 | Decide whether the draft’s files are written into the project.                                                                                |
      | write    | send-agent-message                   | capability | into, files                      | send-agent-message                   | Only when settles.writes is "YES", save the files the draft changed in the project, and read each of them back.                               |
      | asks     | sda-authority-transformation-port.v1 | module     | try-draft-request.v1             | sda-authority-transformation-port.v1 | Decide what is asked of the list: a new draft, or the draft put away or brought back.                                                         |
      | arranged | arrange-agent-conversation           | capability | arrangement                      | arrange-agent-conversation           | Only when asks.on is "YES", make the draft, archive it or restore it.                                                                         |
      | came     | sda-authority-transformation-port.v1 | module     | try-draft-request.v1             | sda-authority-transformation-port.v1 | Decide what opens, and what Undo would send.                                                                                                  |
      | shown    | ide-js                               | module     | opens, status, undo, code, files | ide-js                               | Open the draft or its project, or say in the draft what stands in the way.                                                                    |
      | ended    | sda-authority-transformation-port.v1 | module     | try-draft-request.v1             | sda-authority-transformation-port.v1 | Say what the press came to.                                                                                                                   |

  @scenario:try-draft @providers:ide-js,arrange-agent-conversation
  Scenario: Try a change without touching the project
    Given I have a project open
    When I press Try in a draft
    Then a draft opens with everything the project keeps
    And what I change there is saved in the draft
    And the project stays as it was

    Examples: the fixtures that prove it
      | fixture                             |
      | A project’s draft is made and opens |

  @scenario:keep-draft @providers:ide-js,read-agent-project,send-agent-message,arrange-agent-conversation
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

  @scenario:drop-draft @providers:ide-js,arrange-agent-conversation
  Scenario: Drop a draft that didn’t
    Given a draft I no longer want
    When I press Drop
    Then the project opens as it was
    And the draft stands in Archived
    And Undo stands beside what is said

    Examples: the fixtures that prove it
      | fixture                              |
      | A draft is archived with its changes |

  @scenario:take-back-drop @providers:ide-js,arrange-agent-conversation
  Scenario: Take back a dropped draft
    Given I just dropped a draft
    When I press Undo
    Then the draft opens again with its changes

    Examples: the fixtures that prove it
      | fixture                     |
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

  @scenario:drafts-unpublished @providers:ide-js
  Scenario: Be told when drafts aren’t available yet
    Given the catalogue doesn’t publish drafts yet
    When I look at Try in a draft
    Then it stays unlit and says so
    And nothing is sent

    Examples: the fixtures that prove it
      | fixture                     |
      | Drafts aren’t published yet |

  @scenario:draft-refused @providers:ide-js,arrange-agent-conversation
  Scenario: See why a draft couldn’t be made, kept or dropped
    Given the command or a save is refused
    When its answer comes back
    Then the draft or project stays open, and the code says why
    And nothing I wrote is lost

    Examples: the fixtures that prove it
      | fixture                                |
      | The command refuses to archive a draft |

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
    #@rule asks = {stopped:stopped,on:if(and(equals(begin.goes,"YES"),equals(settles.moved,"NO"),equals(type(stopped),"null")),"YES","NO"),arrangement:if(equals(press,"try"),{project:stands.draft},{projects:[project],archived:equals(equals(press,"restore"),false)})}
    #@map arranged.arrangement = asks.arrangement
    #@rule came.done = and(equals(asks.on,"YES"),equals(type(arranged.code),"null"),equals(arranged.status,"KEPT"))
    #@rule came.code = find([asks.stopped,arranged.code,if(and(equals(asks.on,"YES"),equals(done,false)),"NOT_KEPT",null)],x,equals(type(x),"string"))
    #@rule came.status = if(equals(type(code),"string"),"REFUSED",if(equals(begin.waits,"YES"),"WAITING",if(equals(settles.moved,"YES"),"MOVED",if(or(equals(press,"try"),equals(press,"restore")),"TRYING",if(equals(press,"drop"),"DROPPED","KEPT")))))
    #@rule came = {status:status,code:code,opens:if(done,if(equals(press,"try"),arranged.project,if(equals(press,"restore"),project,stands.of)),null),undo:if(and(done,equals(press,"drop")),{press:"restore",project:project},null)}
    #@map shown.opens = came.opens
    #@map shown.status = came.status
    #@map shown.undo = came.undo
    #@map shown.code = came.code
    #@map shown.files = begin.files
    #@rule ended = {contractId:"tried-draft.v1",status:came.status,press:press,opens:came.opens,files:begin.files,undo:came.undo,code:came.code}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","press","opens","files","undo","code"],"properties":{"contractId":{"const":"tried-draft.v1"},"status":{"type":"string","enum":["TRYING","KEPT","DROPPED","MOVED","WAITING","REFUSED"]},"press":{"type":"string","enum":["try","keep","replace","drop","restore"]},"opens":{"type":["string","null"]},"files":{"type":"array","items":{"type":"string"}},"undo":{"type":["object","null"]},"code":{"type":["string","null"]}}}
    #@case {"label":"A project’s draft is made and opens","given":{"press":"try","project":"d216a021-544d-8359-2853-07957657de81"},"answers":{"stands":{"code":null,"says":null,"offered":"YES","saved":"YES","of":null,"changed":[],"draft":{"name":"Draft 1","color":"gold","start":null,"source":"sha256:f294551ae0d0f2b6cee3edcdd9ad9d5310ad3188494584e7d70c99bc5ed1327f","purpose":"work","maker":"person","draftOf":"d216a021-544d-8359-2853-07957657de81"}},"parent":null,"write":null,"arranged":{"code":null,"status":"KEPT","project":"3bd140b9-b641-4943-a9ac-ce058a6c1747"},"shown":null},"outcome":"TRYING","check":{"code":null,"opens":"3bd140b9-b641-4943-a9ac-ce058a6c1747","press":"try","status":"TRYING","undo":null}}
    #@case {"label":"Two changed files go into the project","given":{"press":"keep","project":"3bd140b9-b641-4943-a9ac-ce058a6c1747"},"answers":{"stands":{"code":null,"says":null,"offered":"YES","saved":"YES","of":"d216a021-544d-8359-2853-07957657de81","changed":["features/check-saved-project.feature","project.json"],"draft":{"name":"Draft 1","color":"gold","start":null,"source":"sha256:5bd5fd03d98663260bac9fa820d0ff0521f48717e5e9291b83bea412dab20bee","purpose":"work","maker":"person","draftOf":"3bd140b9-b641-4943-a9ac-ce058a6c1747"}},"parent":{"code":null,"moved":"NO"},"write":{"code":null,"kept":"YES"},"arranged":{"code":null,"status":"KEPT","project":null},"shown":null},"outcome":"KEPT","check":{"code":null,"opens":"d216a021-544d-8359-2853-07957657de81","press":"keep","status":"KEPT","undo":null}}
    #@case {"label":"A draft that changed nothing","given":{"press":"keep","project":"433d2fca-1ba2-42aa-8349-bb26cd4b5452"},"answers":{"stands":{"code":null,"says":null,"offered":"YES","saved":"YES","of":"b7316ad7-5f76-ef1d-ec28-af5bac55b870","changed":[],"draft":{"name":"Draft 1","color":"green","start":null,"source":"sha256:c4b91f92374332e910cacc10207c6be8d50f7f87dfe6514148bb5c788accf749","purpose":"work","maker":"person","draftOf":"433d2fca-1ba2-42aa-8349-bb26cd4b5452"}},"parent":null,"write":null,"arranged":{"code":null,"status":"KEPT","project":null},"shown":null},"outcome":"KEPT","check":{"code":null,"opens":"b7316ad7-5f76-ef1d-ec28-af5bac55b870","press":"keep","status":"KEPT","undo":null}}
    #@case {"label":"A draft is archived with its changes","given":{"press":"drop","project":"3f0196e0-83ad-4f9d-b9d3-898ef35d316c"},"answers":{"stands":{"code":null,"says":null,"offered":"YES","saved":"YES","of":"d216a021-544d-8359-2853-07957657de81","changed":[],"draft":{"name":"Draft 1","color":"gold","start":null,"source":"sha256:5bd5fd03d98663260bac9fa820d0ff0521f48717e5e9291b83bea412dab20bee","purpose":"work","maker":"person","draftOf":"3f0196e0-83ad-4f9d-b9d3-898ef35d316c"}},"parent":null,"write":null,"arranged":{"code":null,"status":"KEPT","project":null},"shown":null},"outcome":"DROPPED","check":{"code":null,"opens":"d216a021-544d-8359-2853-07957657de81","press":"drop","status":"DROPPED"}}
    #@case {"label":"A dropped draft opens again","given":{"press":"restore","project":"3f0196e0-83ad-4f9d-b9d3-898ef35d316c"},"answers":{"stands":{"code":null,"says":null,"offered":"YES","saved":"YES","of":"d216a021-544d-8359-2853-07957657de81","changed":[],"draft":{"name":"Draft 3","color":"gold","start":null,"source":"sha256:5bd5fd03d98663260bac9fa820d0ff0521f48717e5e9291b83bea412dab20bee","purpose":"work","maker":"person","draftOf":"d216a021-544d-8359-2853-07957657de81"}},"parent":null,"write":null,"arranged":{"code":null,"status":"KEPT","project":null},"shown":null},"outcome":"TRYING","check":{"code":null,"opens":"3f0196e0-83ad-4f9d-b9d3-898ef35d316c","press":"restore","status":"TRYING","undo":null}}
    #@case {"label":"The project was changed since","given":{"press":"keep","project":"d106e4da-10d3-45d8-bbf5-fb828a2e3743"},"answers":{"stands":{"code":null,"says":null,"offered":"YES","saved":"YES","of":"d216a021-544d-8359-2853-07957657de81","changed":["features/check-saved-project.feature","project.json"],"draft":{"name":"Draft 1","color":"gold","start":null,"source":"sha256:5bd5fd03d98663260bac9fa820d0ff0521f48717e5e9291b83bea412dab20bee","purpose":"work","maker":"person","draftOf":"d106e4da-10d3-45d8-bbf5-fb828a2e3743"}},"parent":{"code":null,"moved":"YES"},"write":null,"arranged":null,"shown":null},"outcome":"MOVED","check":{"code":null,"opens":null,"press":"keep","status":"MOVED","undo":null}}
    #@case {"label":"One press keeps the draft’s version","given":{"press":"replace","project":"d106e4da-10d3-45d8-bbf5-fb828a2e3743"},"answers":{"stands":{"code":null,"says":null,"offered":"YES","saved":"YES","of":"d216a021-544d-8359-2853-07957657de81","changed":["features/check-saved-project.feature","project.json"],"draft":{"name":"Draft 1","color":"gold","start":null,"source":"sha256:5bd5fd03d98663260bac9fa820d0ff0521f48717e5e9291b83bea412dab20bee","purpose":"work","maker":"person","draftOf":"d106e4da-10d3-45d8-bbf5-fb828a2e3743"}},"parent":{"code":null,"moved":"YES"},"write":{"code":null,"kept":"YES"},"arranged":{"code":null,"status":"KEPT","project":null},"shown":null},"outcome":"KEPT","check":{"code":null,"opens":"d216a021-544d-8359-2853-07957657de81","press":"replace","status":"KEPT","undo":null}}
    #@case {"label":"Drafts aren’t published yet","given":{"press":"try","project":"d216a021-544d-8359-2853-07957657de81"},"answers":{"stands":{"code":null,"says":null,"offered":"NO","saved":"YES","of":null,"changed":[],"draft":{"name":"Draft 1"}},"parent":null,"write":null,"arranged":null,"shown":null},"outcome":"WAITING","check":{"code":null,"opens":null,"press":"try","status":"WAITING","undo":null}}
    #@case {"label":"The command refuses to archive a draft","given":{"press":"drop","project":"d106e4da-10d3-45d8-bbf5-fb828a2e3743"},"answers":{"stands":{"code":null,"says":null,"offered":"YES","saved":"YES","of":"d216a021-544d-8359-2853-07957657de81","changed":["features/check-saved-project.feature","project.json"],"draft":{"name":"Draft 1","color":"gold","start":null,"source":"sha256:5bd5fd03d98663260bac9fa820d0ff0521f48717e5e9291b83bea412dab20bee","purpose":"work","maker":"person","draftOf":"d106e4da-10d3-45d8-bbf5-fb828a2e3743"}},"parent":null,"write":null,"arranged":{"code":"AGENT_ARRANGEMENT_REFUSED_HERE","status":"REFUSED","project":null},"shown":null},"outcome":"REFUSED","check":{"code":"AGENT_ARRANGEMENT_REFUSED_HERE","opens":null,"press":"drop","status":"REFUSED","undo":null}}
