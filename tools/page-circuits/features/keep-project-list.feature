@capability:keep-project-list
Feature: Keep what I say about my projects
  As an engineer
  I want each change to my list of projects kept with me
  So that every device shows it, and I can take any change back.

  Each answer holds the whole list as it now stands. The estate keeps every run's answer for the person who ran it, so the newest answer is the list, and nothing else is written.

  Background:
    Given the input keep-project-list-request.v1
      | field    | type   | what it is                                                                                       | schema                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
      | list     | string | Whose list it is: projects for mine, check when the change is only tried.                        | {"type":"string","enum":["projects","check"]}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
      | kept     | array  | What was last kept of each project.                                                              | {"type":"array","maxItems":5000,"items":{"type":"object","additionalProperties":false,"required":["projectId"],"properties":{"projectId":{"type":"string","pattern":"^[A-Za-z0-9-]{1,120}$"},"name":{"type":"string","maxLength":60},"archived":{"type":"boolean"},"purpose":{"type":"string","enum":["work","test"]},"start":{"type":"string","enum":["software","repository","estate","run","empty"]},"source":{"type":"string","maxLength":400},"maker":{"type":"string","enum":["person","agent"]},"draftOf":{"type":"string","pattern":"^[A-Za-z0-9-]{1,120}$"},"at":{"type":"number"}}}} |
      | projects | array  | The projects the change is for, each by its ID.                                                  | {"type":"array","minItems":1,"maxItems":500,"items":{"type":"string","pattern":"^[A-Za-z0-9-]{1,120}$"}}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
      | change   | object | What is now true of them: a name, archived or not, work or test, or what a new one started from. | {"type":"object","additionalProperties":false,"properties":{"name":{"type":"string","maxLength":60},"archived":{"type":"boolean"},"purpose":{"type":"string","enum":["work","test"]},"start":{"type":"string","enum":["software","repository","estate","run","empty"]},"source":{"type":"string","maxLength":400},"maker":{"type":"string","enum":["person","agent"]},"draftOf":{"type":"string","pattern":"^[A-Za-z0-9-]{1,120}$"}}}                                                                                                                                                          |
      | at       | number | When I made the change, in milliseconds since 1970.                                              | {"type":"number"}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
    When I change one or more of my projects
    Then it ends at one of its outcomes in keep-project-list-result.v1
      | outcome | classification | what it means                                                          | decided by                   |
      | KEPT    | success        | The change is kept, and the answer is my whole list.                   | answered.status is "KEPT"    |
      | REFUSED | failure        | The change can’t be kept. The answer says why, with my list as it was. | answered.status is "REFUSED" |
    And it calls its providers
      | step     | provider                             | kind     | takes                            | spec                                 | what it is asked for                                               |
      | answered | sda-authority-transformation-port.v1 | platform | list, kept, projects, change, at | sda-authority-transformation-port.v1 | Put the change over what was kept, and answer with the whole list. |

  @scenario:change-several @providers:sda-authority-transformation-port.v1
  Scenario: Change several projects at once
    Given the projects I selected
    When I archive them, restore them, or keep them as work or tests
    Then one run keeps the change for all of them
    And what was kept of my other projects stays as it was

    Examples: the fixtures that prove it
      | fixture                    |
      | Two projects kept as tests |
      | One of them archived       |

  @scenario:change-again @providers:sda-authority-transformation-port.v1
  Scenario: Take a change back
    Given a project I archived
    When I press Undo
    Then the later change stands, and what else was kept of it stays

    Examples: the fixtures that prove it
      | fixture                |
      | The archive taken back |

  @scenario:rename-one @providers:sda-authority-transformation-port.v1
  Scenario: Give a project a new name
    Given one project and the name I typed
    When I rename it
    Then the name is kept, and its ID stays

    Examples: the fixtures that prove it
      | fixture           |
      | A project renamed |

  @scenario:record-start @providers:sda-authority-transformation-port.v1
  Scenario: Remember what a new project is
    Given a project was just made
    When what it started from is kept
    Then my list says whether it is a test, who made it, and which project it is a draft of

    Examples: the fixtures that prove it
      | fixture           |
      | A draft just made |

  @scenario:refuse-change @providers:sda-authority-transformation-port.v1
  Scenario: Hear why a change can’t be kept
    Given one name for several projects, a blank name, a change that says nothing, or a draft of itself
    When it is asked
    Then the answer says which
    And my list stays as it was

    Examples: the fixtures that prove it
      | fixture                    |
      | A change that says nothing |
      | One name for two projects  |
      | A blank name               |
      | A draft of itself          |

    #@rule answered.names = equals(type(change.name),"string")
    #@rule answered.code = if(equals(length(object-entries(change)),0),"NOTHING_CHANGED",if(and(names,greater-than(length(projects),1)),"ONE_NAME_FOR_SEVERAL",if(and(names,equals(matches(concat(change.name),"^.*[^ ].*$"),false)),"PROJECT_NAME_BLANK",if(includes(projects,concat(change.draftOf)),"DRAFT_OF_ITSELF",null))))
    #@rule answered.known = map(kept,k,k.projectId)
    #@rule answered.stood = map(kept,k,if(includes(projects,k.projectId),merge(k,change,{at:at}),k))
    #@rule answered.fresh = map(filter(projects,p,equals(includes(known,p),false)),p,merge({projectId:p},change,{at:at}))
    #@rule answered = {contractId:"keep-project-list-result.v1",status:if(equals(type(code),"null"),"KEPT","REFUSED"),code:code,list:list,projects:if(equals(type(code),"null"),flat-map([stood,fresh],part,part),kept)}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","code","list","projects"],"properties":{"contractId":{"const":"keep-project-list-result.v1"},"status":{"enum":["KEPT","REFUSED"]},"code":{"enum":["NOTHING_CHANGED","ONE_NAME_FOR_SEVERAL","PROJECT_NAME_BLANK","DRAFT_OF_ITSELF",null]},"list":{"enum":["projects","check"]},"projects":{"type":"array"}}}
    #@case {"label":"Two projects kept as tests","given":{"list":"check","kept":[],"projects":["d216a021-544d-8359-2853-07957657de81","45ae1c57-646e-03e0-f683-9e305bf1f3f1"],"change":{"purpose":"test"},"at":1798668000000},"answers":{},"outcome":"KEPT","check":{"code":null,"list":"check","status":"KEPT"}}
    #@case {"label":"One of them archived","given":{"list":"check","kept":[{"projectId":"d216a021-544d-8359-2853-07957657de81","purpose":"test","at":1798668000000},{"projectId":"45ae1c57-646e-03e0-f683-9e305bf1f3f1","purpose":"test","at":1798668000000}],"projects":["45ae1c57-646e-03e0-f683-9e305bf1f3f1"],"change":{"archived":true},"at":1798668001000},"answers":{},"outcome":"KEPT","check":{"code":null,"list":"check","status":"KEPT"}}
    #@case {"label":"The archive taken back","given":{"list":"check","kept":[{"projectId":"d216a021-544d-8359-2853-07957657de81","purpose":"test","at":1798668000000},{"projectId":"45ae1c57-646e-03e0-f683-9e305bf1f3f1","purpose":"test","at":1798668001000,"archived":true}],"projects":["45ae1c57-646e-03e0-f683-9e305bf1f3f1"],"change":{"archived":false},"at":1798668002000},"answers":{},"outcome":"KEPT","check":{"code":null,"list":"check","status":"KEPT"}}
    #@case {"label":"A project renamed","given":{"list":"check","kept":[{"projectId":"d216a021-544d-8359-2853-07957657de81","purpose":"test","at":1798668000000},{"projectId":"45ae1c57-646e-03e0-f683-9e305bf1f3f1","purpose":"test","at":1798668002000,"archived":false}],"projects":["d216a021-544d-8359-2853-07957657de81"],"change":{"name":"Start check · input"},"at":1798668003000},"answers":{},"outcome":"KEPT","check":{"code":null,"list":"check","status":"KEPT"}}
    #@case {"label":"A draft just made","given":{"list":"check","kept":[{"projectId":"d216a021-544d-8359-2853-07957657de81","purpose":"test","at":1798668000000},{"projectId":"45ae1c57-646e-03e0-f683-9e305bf1f3f1","purpose":"test","at":1798668002000,"archived":false}],"projects":["5f8483d0-8ee8-715c-8c84-7f5fffed3857"],"change":{"start":"software","source":"api","purpose":"work","maker":"person","draftOf":"d216a021-544d-8359-2853-07957657de81"},"at":1798668004000},"answers":{},"outcome":"KEPT","check":{"code":null,"list":"check","status":"KEPT"}}
    #@case {"label":"A change that says nothing","given":{"list":"check","kept":[{"projectId":"d216a021-544d-8359-2853-07957657de81","purpose":"test","at":1798668000000},{"projectId":"45ae1c57-646e-03e0-f683-9e305bf1f3f1","purpose":"test","at":1798668000000}],"projects":["d216a021-544d-8359-2853-07957657de81"],"change":{},"at":1798668000000},"answers":{},"outcome":"REFUSED","check":{"code":"NOTHING_CHANGED","list":"check","status":"REFUSED"}}
    #@case {"label":"One name for two projects","given":{"list":"check","kept":[{"projectId":"d216a021-544d-8359-2853-07957657de81","purpose":"test","at":1798668000000},{"projectId":"45ae1c57-646e-03e0-f683-9e305bf1f3f1","purpose":"test","at":1798668000000}],"projects":["d216a021-544d-8359-2853-07957657de81","45ae1c57-646e-03e0-f683-9e305bf1f3f1"],"change":{"name":"One name"},"at":1798668000000},"answers":{},"outcome":"REFUSED","check":{"code":"ONE_NAME_FOR_SEVERAL","list":"check","status":"REFUSED"}}
    #@case {"label":"A blank name","given":{"list":"check","kept":[],"projects":["d216a021-544d-8359-2853-07957657de81"],"change":{"name":"   "},"at":1798668000000},"answers":{},"outcome":"REFUSED","check":{"code":"PROJECT_NAME_BLANK","list":"check","status":"REFUSED"}}
    #@case {"label":"A draft of itself","given":{"list":"check","kept":[],"projects":["d216a021-544d-8359-2853-07957657de81"],"change":{"draftOf":"d216a021-544d-8359-2853-07957657de81"},"at":1798668000000},"answers":{},"outcome":"REFUSED","check":{"code":"DRAFT_OF_ITSELF","list":"check","status":"REFUSED"}}
