@capability:arrange-my-projects
Feature: Keep what I say about my projects with the projects
  As an engineer
  I want a change to my list of projects kept with each project it is for
  So that every device shows it, and two devices changing the list at once both keep what they changed.

  Each project has one head in MongoDB. It holds what I said of the project and the version it stands at.
  A change writes only the facts it names, on the projects it names. My whole list is read afterwards, so the answer shows what every device said.
  It replaces the list keep-project-list held as one text.

  Background:
    Given the input arrange-my-projects-request.v1
      | field   | type  | what it is                                                | schema                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
      | changes | array | One for each project: its ID, and what is now true of it. | {"type":"array","minItems":1,"maxItems":1000,"items":{"type":"object","additionalProperties":false,"required":["project","facts"],"properties":{"project":{"type":"string","pattern":"^[-A-Za-z0-9]{1,80}$"},"facts":{"type":"object","additionalProperties":false,"properties":{"name":{"type":"string","maxLength":60},"archived":{"type":"boolean"},"purpose":{"type":"string","enum":["work","test"]},"start":{"type":"string","enum":["software","repository","estate","run","empty"]},"source":{"type":"string","maxLength":400},"maker":{"type":"string","enum":["person","agent"]},"draftOf":{"type":"string","pattern":"^[-A-Za-z0-9]{1,80}$"}}}}}} |
    When I change one or more of my projects
    Then it ends at one of its outcomes in arrange-my-projects-result.v1
      | outcome     | classification | what it means                                                            | decided by                       |
      | KEPT        | success        | The change is kept, and I see my whole list as MongoDB read it back.     | answered.status is "KEPT"        |
      | REFUSED     | failure        | The change can't be kept as it is. I see why, and MongoDB wasn't opened. | answered.status is "REFUSED"     |
      | UNAVAILABLE | failure        | MongoDB didn't confirm it. I see why.                                    | answered.status is "UNAVAILABLE" |
    And it calls its providers
      | step     | provider                             | kind     | takes                                            | spec                                 | what it is asked for                                                     |
      | caller   | sfx-mongodb-project-caller-port.v1   | platform | capability                                       | sfx-mongodb-project-caller-port.v1   | Find the one person running this now.                                    |
      | checked  | sda-authority-transformation-port.v1 | platform | changes, caller                                  | sda-authority-transformation-port.v1 | Check every change before any is written.                                |
      | changed  | sfx-mongodb-project-head-port.v1     | platform | person, branch, version, facts                   | sfx-mongodb-project-head-port.v1     | Only when checked.status is "READY", write each fact on its own project. |
      | listed   | sfx-mongodb-project-read-port.v1     | platform | person, project, branch, heads, documents, kinds | sfx-mongodb-project-read-port.v1     | Only when changed.answered is true, read all my projects back.           |
      | answered | sda-authority-transformation-port.v1 | platform | changes, checked, changed, listed                | sda-authority-transformation-port.v1 | Check that each fact was read back, and give me the list.                |

  @scenario:change-several @providers:sfx-mongodb-project-caller-port.v1,sda-authority-transformation-port.v1,sfx-mongodb-project-head-port.v1,sfx-mongodb-project-read-port.v1
  Scenario: Change several projects at once
    Given the projects I selected
    When I archive, restore or rename them, or keep them as work or tests
    Then each project holds its own change
    And what was said of my other projects stays

    Examples: the fixtures that prove it
      | fixture                    |
      | Two projects kept as tests |

  @scenario:change-together @providers:sfx-mongodb-project-caller-port.v1,sda-authority-transformation-port.v1,sfx-mongodb-project-head-port.v1,sfx-mongodb-project-read-port.v1
  Scenario: Keep what another device changed at the same moment
    Given another device archived a project while I renamed one
    When my change is kept
    Then the list shows both

    Examples: the fixtures that prove it
      | fixture                        |
      | Another device changed one too |

  @scenario:change-refused @providers:sfx-mongodb-project-caller-port.v1,sda-authority-transformation-port.v1
  Scenario: Be told why a change can't be kept
    Given a blank name, one project named twice, a draft of itself, a change that says nothing, or a person who can't be told
    When it is sent
    Then I see why, and MongoDB isn't opened

    Examples: the fixtures that prove it
      | fixture                    |
      | A blank name               |
      | One project named twice    |
      | A draft of itself          |
      | A change that says nothing |
      | Two people at once         |

  @scenario:not-confirmed @providers:sfx-mongodb-project-caller-port.v1,sda-authority-transformation-port.v1,sfx-mongodb-project-head-port.v1,sfx-mongodb-project-read-port.v1
  Scenario: Be told when MongoDB doesn't confirm it
    Given MongoDB doesn't answer, or reads back something else
    When my change is sent
    Then I see why, and nothing is shown as kept

    Examples: the fixtures that prove it
      | fixture                      |
      | No answer to the change      |
      | A fact that wasn't read back |

    #@const caller.capability = "arrange-my-projects"
    #@rule checked.known = and(equals(caller.answered,true),equals(caller.people,1),equals(type(caller.person),"string"))
    #@rule checked.named = map(filter(changes,c,equals(type(c.facts.name),"string")),n,trim(n.facts.name))
    #@rule checked.rows = map(changes,c,{project:c.project,facts:if(equals(type(c.facts.name),"string"),merge(c.facts,{name:trim(c.facts.name)}),c.facts)})
    #@rule checked.code = if(some(changes,c,equals(length(object-entries(c.facts)),0)),"NOTHING_CHANGED",if(some(named,n,equals(length(n),0)),"PROJECT_NAME_BLANK",if(some(changes,c,equals(c.facts.draftOf,c.project)),"DRAFT_OF_ITSELF",if(equals(length(unique(map(changes,c,c.project))),length(changes)),if(known,null,"PROJECT_CALLER_NOT_CONFIRMED"),"PROJECT_CHANGED_TWICE"))))
    #@rule checked = {status:if(equals(code,null),"READY","REFUSED"),code:code,person:if(known,caller.person,null),rows:rows}
    #@map changed.person = checked.person
    #@const changed.branch = "main"
    #@const changed.version = null
    #@map changed.facts = checked.rows
    #@map listed.person = checked.person
    #@const listed.project = null
    #@const listed.branch = "main"
    #@const listed.heads = "all"
    #@const listed.documents = []
    #@const listed.kinds = []
    #@rule answered.heads = if(equals(listed.answered,true),listed.heads,[])
    #@rule answered.back = map(checked.rows,r,{want:r.facts,have:find(heads,h,equals(h.project,r.project))})
    #@rule answered.kept = and(greater-than(length(heads),0),every(back,b,structural-equals(merge(b.have.facts,b.want),b.have.facts)))
    #@rule answered.heard = find([changed.code,listed.code],c,equals(type(c),"string"))
    #@rule answered.status = if(equals(checked.status,"READY"),if(and(equals(changed.answered,true),equals(listed.answered,true),kept),"KEPT","UNAVAILABLE"),"REFUSED")
    #@rule answered = {contractId:"arrange-my-projects-result.v1",status:status,code:if(equals(status,"REFUSED"),checked.code,if(equals(status,"UNAVAILABLE"),if(equals(type(heard),"string"),heard,"MONGODB_NOT_CONFIRMED"),null)),readAt:if(equals(listed.answered,true),listed.at,null),projects:if(equals(status,"KEPT"),map(heads,h,merge(h.facts,{projectId:h.project,version:h.version,generation:h.generation})),[])}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","code","readAt","projects"],"properties":{"contractId":{"const":"arrange-my-projects-result.v1"},"status":{"enum":["KEPT","REFUSED","UNAVAILABLE"]},"code":{"type":["string","null"]},"readAt":{"type":["string","null"]},"projects":{"type":"array","items":{"type":"object","required":["projectId","version","generation"],"properties":{"projectId":{"type":"string"},"name":{"type":"string"},"archived":{"type":"boolean"},"purpose":{"type":"string"},"start":{"type":"string"},"source":{"type":"string"},"maker":{"type":"string"},"draftOf":{"type":"string"},"at":{"type":"string"},"version":{"type":["string","null"]},"generation":{"type":"integer"}}}}}}
    #@case {"label":"Two projects kept as tests","given":{"changes":[{"project":"d216a021-544d-8359-2853-07957657de81","facts":{"purpose":"test"}},{"project":"45ae1c57-646e-03e0-f683-9e305bf1f3f1","facts":{"purpose":"test"}}]},"answers":{"caller":{"answered":true,"people":1,"person":"00000000-0000-4000-8000-000000000001"},"changed":{"answered":true,"moved":false,"heads":[]},"listed":{"answered":true,"at":"2026-12-30T23:45:43.683Z","heads":[{"project":"45ae1c57-646e-03e0-f683-9e305bf1f3f1","branch":"main","version":null,"manifest":null,"generation":0,"facts":{"at":"2026-12-30T23:45:43.655Z","purpose":"test"},"at":null},{"project":"d216a021-544d-8359-2853-07957657de81","branch":"main","version":null,"manifest":null,"generation":0,"facts":{"at":"2026-12-30T23:45:43.655Z","purpose":"test"},"at":null},{"project":"start-check-versions","branch":"main","version":"sha256:c35654df07cf31f1c030c7050637a65a111e5a338af984215dc3661bfe7d5e1f","manifest":"sha256:90df8f1183cb8e040253f025dd5e9dd63e3f4e7331aa2955c7a22ebffd8fa3a4","generation":2,"facts":{},"at":"2026-12-30T23:45:31.026Z"}],"documents":[],"listed":[]}},"outcome":"KEPT","check":{"status":"KEPT","code":null}}
    #@case {"label":"Another device changed one too","given":{"changes":[{"project":"d216a021-544d-8359-2853-07957657de81","facts":{"name":"Start check · input"}}]},"answers":{"caller":{"answered":true,"people":1,"person":"00000000-0000-4000-8000-000000000001"},"changed":{"answered":true,"moved":false,"heads":[]},"listed":{"answered":true,"at":"2026-12-30T23:45:43.727Z","heads":[{"project":"45ae1c57-646e-03e0-f683-9e305bf1f3f1","branch":"main","version":null,"manifest":null,"generation":0,"facts":{"at":"2026-12-30T23:45:43.689Z","purpose":"test","archived":true},"at":null},{"project":"d216a021-544d-8359-2853-07957657de81","branch":"main","version":null,"manifest":null,"generation":0,"facts":{"at":"2026-12-30T23:45:43.704Z","purpose":"test","name":"Start check · input"},"at":null},{"project":"start-check-versions","branch":"main","version":"sha256:c35654df07cf31f1c030c7050637a65a111e5a338af984215dc3661bfe7d5e1f","manifest":"sha256:90df8f1183cb8e040253f025dd5e9dd63e3f4e7331aa2955c7a22ebffd8fa3a4","generation":2,"facts":{},"at":"2026-12-30T23:45:31.026Z"}],"documents":[],"listed":[]}},"outcome":"KEPT","check":{"status":"KEPT","code":null}}
    #@case {"label":"A blank name","given":{"changes":[{"project":"d216a021-544d-8359-2853-07957657de81","facts":{"name":"   "}}]},"answers":{"caller":{"answered":true,"people":1,"person":"00000000-0000-4000-8000-000000000001"}},"outcome":"REFUSED","check":{"status":"REFUSED","code":"PROJECT_NAME_BLANK"}}
    #@case {"label":"One project named twice","given":{"changes":[{"project":"d216a021-544d-8359-2853-07957657de81","facts":{"archived":true}},{"project":"d216a021-544d-8359-2853-07957657de81","facts":{"archived":false}}]},"answers":{"caller":{"answered":true,"people":1,"person":"00000000-0000-4000-8000-000000000001"}},"outcome":"REFUSED","check":{"status":"REFUSED","code":"PROJECT_CHANGED_TWICE"}}
    #@case {"label":"A draft of itself","given":{"changes":[{"project":"d216a021-544d-8359-2853-07957657de81","facts":{"draftOf":"d216a021-544d-8359-2853-07957657de81"}}]},"answers":{"caller":{"answered":true,"people":1,"person":"00000000-0000-4000-8000-000000000001"}},"outcome":"REFUSED","check":{"status":"REFUSED","code":"DRAFT_OF_ITSELF"}}
    #@case {"label":"A change that says nothing","given":{"changes":[{"project":"d216a021-544d-8359-2853-07957657de81","facts":{}}]},"answers":{"caller":{"answered":true,"people":1,"person":"00000000-0000-4000-8000-000000000001"}},"outcome":"REFUSED","check":{"status":"REFUSED","code":"NOTHING_CHANGED"}}
    #@case {"label":"Two people at once","given":{"changes":[{"project":"d216a021-544d-8359-2853-07957657de81","facts":{"archived":true}}]},"answers":{"caller":{"answered":true,"people":2,"person":"00000000-0000-4000-8000-000000000001"}},"outcome":"REFUSED","check":{"status":"REFUSED","code":"PROJECT_CALLER_NOT_CONFIRMED"}}
    #@case {"label":"No answer to the change","given":{"changes":[{"project":"d216a021-544d-8359-2853-07957657de81","facts":{"archived":true}}]},"answers":{"caller":{"answered":true,"people":1,"person":"00000000-0000-4000-8000-000000000001"},"changed":{"answered":false,"code":"MONGODB_NOT_REACHED"}},"outcome":"UNAVAILABLE","check":{"status":"UNAVAILABLE","code":"MONGODB_NOT_REACHED"}}
    #@case {"label":"A fact that wasn't read back","given":{"changes":[{"project":"5f8483d0-8ee8-715c-8c84-7f5fffed3857","facts":{"archived":true}}]},"answers":{"caller":{"answered":true,"people":1,"person":"00000000-0000-4000-8000-000000000001"},"changed":{"answered":true,"moved":false,"heads":[]},"listed":{"answered":true,"at":"2026-12-30T23:45:43.770Z","heads":[{"project":"45ae1c57-646e-03e0-f683-9e305bf1f3f1","branch":"main","version":null,"manifest":null,"generation":0,"facts":{"at":"2026-12-30T23:45:43.689Z","purpose":"test","archived":true},"at":null},{"project":"d216a021-544d-8359-2853-07957657de81","branch":"main","version":null,"manifest":null,"generation":0,"facts":{"at":"2026-12-30T23:45:43.704Z","purpose":"test","name":"Start check · input"},"at":null},{"project":"start-check-versions","branch":"main","version":"sha256:c35654df07cf31f1c030c7050637a65a111e5a338af984215dc3661bfe7d5e1f","manifest":"sha256:90df8f1183cb8e040253f025dd5e9dd63e3f4e7331aa2955c7a22ebffd8fa3a4","generation":2,"facts":{},"at":"2026-12-30T23:45:31.026Z"}],"documents":[],"listed":[]}},"outcome":"UNAVAILABLE","check":{"status":"UNAVAILABLE","code":"MONGODB_NOT_CONFIRMED"}}
