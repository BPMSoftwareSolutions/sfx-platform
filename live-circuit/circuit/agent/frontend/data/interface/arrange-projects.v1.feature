@capability:arrange-projects.v1
Feature: Keep my projects in order
  As an engineer
  I want to archive, restore, rename and sort my projects, several at once
  So that my list holds what I am working on, and nothing I put away is lost.

  A change shows at once and can be undone, so nothing asks me to confirm it. Archiving puts a project out of the list and keeps everything in it: its files, its conversations and its runs.

  Background:
    Given the input arrange-projects-request.v1
      | field    | type   | what it is                                      | schema                                                                                                     |
      | change   | string | What the engineer pressed.                      | {"type":"string","enum":["archive","restore","rename","test","work"]}                                      |
      | projects | array  | The projects it is pressed for, each by its ID. | {"type":"array","maxItems":200,"uniqueItems":true,"items":{"type":"string","minLength":1,"maxLength":120}} |
      | name     | string | The new name; null for any other change.        | {"type":["string","null"],"maxLength":60}                                                                  |
    When the engineer archives, restores, renames or sorts one or more projects
    Then it ends at one of its outcomes in arranged-projects.v1
      | outcome   | classification | what it means                                                                      | decided by                  |
      | ARRANGED  | success        | The change is kept, the list shows it, and Undo stands ready.                      | ended.status is "ARRANGED"  |
      | UNCHANGED | failure        | No project is chosen, or the name is empty or the one it has. Nothing is sent.     | ended.status is "UNCHANGED" |
      | WAITING   | failure        | What the engineer said of the projects couldn’t be read. Say so, and send nothing. | ended.status is "WAITING"   |
      | REFUSED   | failure        | The change wasn’t kept. Put the projects back as they were, and say why.           | ended.status is "REFUSED"   |
    And it calls its providers
      | step    | provider                             | kind       | takes                        | spec                                 | what it is asked for                                                                                              |
      | form    | ide-js                               | module     | asked                        | ide-js                               | Check the request against its contract, and say how the list has those projects and whether a change can be kept. |
      | begin   | sda-authority-transformation-port.v1 | module     | arrange-projects-request.v1  | sda-authority-transformation-port.v1 | Decide whether the change is sent, and what would take it back.                                                   |
      | shown   | ide-js                               | module     | change, projects, name, undo | ide-js                               | Only when begin.sends is "YES", show the change in the list at once.                                              |
      | asks    | keep-project-list                    | capability | projects, change             | keep-project-list                    | Only when begin.sends is "YES", keep the change for every project named, in one run.                              |
      | settled | sda-authority-transformation-port.v1 | module     | arrange-projects-request.v1  | sda-authority-transformation-port.v1 | Decide whether the change was kept.                                                                               |
      | listed  | list-agent-conversations             | capability | projects                     | list-agent-conversations             | Only when settled.kept is "YES", read the list again, with everything the engineer said of it.                    |
      | put     | ide-js                               | module     | back, code                   | ide-js                               | Only when settled.back is "YES", put the projects back as they were, and say why.                                 |
      | ended   | sda-authority-transformation-port.v1 | module     | arrange-projects-request.v1  | sda-authority-transformation-port.v1 | Say what the change came to, and what Undo would send.                                                            |

  @scenario:archive-projects @providers:ide-js,keep-project-list,list-agent-conversations
  Scenario: Archive the projects I’m done with
    Given I selected one project or several in Project code
    When I press Archive
    Then they leave the list at once and stand in Archived
    And their files, conversations and runs stay
    And each still opens from its address
    And nothing asks me to confirm it

    Examples: the fixtures that prove it
      | fixture              |
      | One project archived |
      | One project archived |

  @scenario:undo-change @providers:ide-js,keep-project-list,list-agent-conversations
  Scenario: Take back the last change
    Given I archived, restored, renamed or sorted projects
    When I press Undo
    Then they stand where they were, with the names they had

    Examples: the fixtures that prove it
      | fixture               |
      | An archive taken back |
      | An archive taken back |

  @scenario:restore-projects @providers:ide-js,keep-project-list,list-agent-conversations
  Scenario: Bring an archived project back
    Given a project stands in Archived
    When I press Restore beside it
    Then it stands with the projects that started from the same thing
    And a test I restore stays in Test projects for another seven days

    Examples: the fixtures that prove it
      | fixture               |
      | An archive taken back |

  @scenario:rename-project @providers:ide-js,keep-project-list,list-agent-conversations
  Scenario: Rename a project
    Given I typed another name for a project
    When I press Enter
    Then the list and the project show the new name
    And its address doesn’t change

    Examples: the fixtures that prove it
      | fixture           |
      | A project renamed |
      | A project renamed |

  @scenario:sort-tests @providers:ide-js,keep-project-list,list-agent-conversations
  Scenario: Say which of my projects are tests
    Given I selected projects I only made to try something
    When I press Test projects
    Then they stand in Test projects, apart from my work
    And My work moves one back

    Examples: the fixtures that prove it
      | fixture                    |
      | My checks said to be tests |
      | My checks said to be tests |

  @scenario:nothing-to-change @providers:ide-js
  Scenario: Send nothing when nothing changes
    Given no project is selected, or the name I typed is empty or the one it has
    When I press for the change
    Then the list stays as it was
    And nothing is sent

    Examples: the fixtures that prove it
      | fixture                 |
      | The name it already has |
      | The name it already has |

  @scenario:changes-unread @providers:ide-js
  Scenario: Be told when a change can’t be kept just now
    Given what I said of my projects couldn’t be read
    When my projects are listed
    Then the list says so, and offers to read it again
    And nothing is sent

    Examples: the fixtures that prove it
      | fixture                           |
      | A list whose changes weren’t read |
      | A list whose changes weren’t read |

  @scenario:change-refused @providers:ide-js,keep-project-list
  Scenario: See why a change wasn’t kept
    Given the estate refuses the change, or doesn’t answer
    When I press Archive
    Then the projects come back to where they were
    And the list says why, with the code

    Examples: the fixtures that prove it
      | fixture                                 |
      | A change that couldn’t reach the estate |
      | A change that couldn’t reach the estate |

    #@map form.asked = {contractId:"arrange-projects-request.v1",change:change,projects:projects,name:name}
    #@rule begin.typed = if(equals(type(name),"string"),trim(name),"")
    #@rule begin.stopped = find([form.code,form.says],x,equals(type(x),"string"))
    #@rule begin.idle = or(equals(length(projects),0),and(equals(change,"rename"),or(equals(length(typed),0),equals(typed,form.was),equals(equals(length(projects),1),false))))
    #@rule begin = {stopped:stopped,idle:if(idle,"YES","NO"),name:typed,sends:if(and(equals(type(stopped),"null"),equals(idle,false),equals(form.offered,"YES")),"YES","NO"),undo:{change:if(equals(change,"archive"),"restore",if(equals(change,"restore"),"archive",if(equals(change,"test"),"work",if(equals(change,"work"),"test","rename")))),projects:projects,name:if(equals(change,"rename"),form.was,null)}}
    #@map shown.change = change
    #@map shown.projects = projects
    #@map shown.name = begin.name
    #@map shown.undo = begin.undo
    #@map asks.projects = projects
    #@map asks.change = if(equals(change,"rename"),{name:begin.name},if(or(equals(change,"test"),equals(change,"work")),{purpose:change},{archived:equals(change,"archive")}))
    #@rule settled.code = find([shown.code,asks.code,if(and(equals(begin.sends,"YES"),equals(equals(asks.status,"KEPT"),false)),"NOT_KEPT",null)],x,equals(type(x),"string"))
    #@rule settled = {code:code,kept:if(and(equals(begin.sends,"YES"),equals(type(code),"null")),"YES","NO"),back:if(and(equals(begin.sends,"YES"),equals(type(code),"string")),"YES","NO")}
    #@map listed.projects = projects
    #@map put.back = begin.undo
    #@map put.code = settled.code
    #@rule ended.status = if(or(equals(type(begin.stopped),"string"),equals(settled.back,"YES")),"REFUSED",if(equals(begin.idle,"YES"),"UNCHANGED",if(equals(begin.sends,"NO"),"WAITING","ARRANGED")))
    #@rule ended = {contractId:"arranged-projects.v1",status:status,change:change,projects:projects,undo:if(equals(status,"ARRANGED"),begin.undo,null),code:find([begin.stopped,settled.code],x,equals(type(x),"string"))}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","change","projects","undo","code"],"properties":{"contractId":{"const":"arranged-projects.v1"},"status":{"type":"string","enum":["ARRANGED","UNCHANGED","WAITING","REFUSED"]},"change":{"type":"string","enum":["archive","restore","rename","test","work"]},"projects":{"type":"array","items":{"type":"string"}},"undo":{"type":["object","null"],"additionalProperties":false,"required":["change","projects","name"],"properties":{"change":{"type":"string","enum":["archive","restore","rename","test","work"]},"projects":{"type":"array","items":{"type":"string"}},"name":{"type":["string","null"]}}},"code":{"type":["string","null"]}}}
    #@case {"label":"One project archived","given":{"change":"archive","projects":["08caad08-4ea2-7aec-b0e3-b64003d41a10"],"name":null},"answers":{"form":{"code":null,"says":null,"offered":"YES","was":"is-odd · a80ee0d8"},"shown":{"code":null},"asks":{"status":"KEPT","code":null},"listed":{"code":null},"put":null},"outcome":"ARRANGED","check":{"change":"archive","code":null,"status":"ARRANGED"}}
    #@case {"label":"An archive taken back","given":{"change":"restore","projects":["08caad08-4ea2-7aec-b0e3-b64003d41a10"],"name":null},"answers":{"form":{"code":null,"says":null,"offered":"YES","was":"is-odd · a80ee0d8"},"shown":{"code":null},"asks":{"status":"KEPT","code":null},"listed":{"code":null},"put":null},"outcome":"ARRANGED","check":{"change":"restore","code":null,"status":"ARRANGED"}}
    #@case {"label":"A project renamed","given":{"change":"rename","projects":["08caad08-4ea2-7aec-b0e3-b64003d41a10"],"name":"is-odd · a80ee0d8"},"answers":{"form":{"code":null,"says":null,"offered":"YES","was":"is-odd by hand"},"shown":{"code":null},"asks":{"status":"KEPT","code":null},"listed":{"code":null},"put":null},"outcome":"ARRANGED","check":{"change":"rename","code":null,"status":"ARRANGED"}}
    #@case {"label":"My checks said to be tests","given":{"change":"test","projects":["d216a021-544d-8359-2853-07957657de81","45ae1c57-646e-03e0-f683-9e305bf1f3f1","289df7ac-01a4-1ce5-99ae-e47bf7ef7563","5f8483d0-8ee8-715c-8c84-7f5fffed3857","b7316ad7-5f76-ef1d-ec28-af5bac55b870","ff8b793c-3fe9-8b3c-3d4b-fd6e963ab55b","0840ef40-0555-92d8-f457-428e88b25df1","138552b2-e010-7880-5bb3-c7e81f0039de"],"name":null},"answers":{"form":{"code":null,"says":null,"offered":"YES","was":"Start check · input"},"shown":{"code":null},"asks":{"status":"KEPT","code":null},"listed":{"code":null},"put":null},"outcome":"ARRANGED","check":{"change":"test","code":null,"status":"ARRANGED"}}
    #@case {"label":"The name it already has","given":{"change":"rename","projects":["08caad08-4ea2-7aec-b0e3-b64003d41a10"],"name":"is-odd · a80ee0d8"},"answers":{"form":{"code":null,"says":null,"offered":"YES","was":"is-odd · a80ee0d8"},"shown":null,"asks":null,"listed":null,"put":null},"outcome":"UNCHANGED","check":{"change":"rename","code":null,"status":"UNCHANGED","undo":null}}
    #@case {"label":"A list whose changes weren’t read","given":{"change":"archive","projects":["08caad08-4ea2-7aec-b0e3-b64003d41a10"],"name":null},"answers":{"form":{"code":null,"says":null,"offered":"NO","was":"is-odd · a80ee0d8"},"shown":null,"asks":null,"listed":null,"put":null},"outcome":"WAITING","check":{"change":"archive","code":null,"status":"WAITING","undo":null}}
    #@case {"label":"A change that couldn’t reach the estate","given":{"change":"archive","projects":["45ae1c57-646e-03e0-f683-9e305bf1f3f1"],"name":null},"answers":{"form":{"code":null,"says":null,"offered":"YES","was":"Start check · empty"},"shown":{"code":null},"asks":{"status":"REFUSED","code":"API_UNREACHABLE"},"listed":null,"put":{"code":null}},"outcome":"REFUSED","check":{"change":"archive","code":"API_UNREACHABLE","status":"REFUSED","undo":null}}
