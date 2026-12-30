@capability:arrange-agent-projects.v1
Feature: Keep what a person says about their projects
  As an engineer
  I want each change to my projects kept as one run of my own
  So that the list answers with it on every device, and any change can be taken back.

  This is the part of arrange-agent-conversation that answers for projects. What it answers for conversations is unchanged. The command keeps what was asked and changes nothing else: the list applies it only to projects of the person who asked.

  Background:
    Given the input arrange-agent-conversation-request.v1
      | field    | type               | what it is                                                                                                                                             | schema                      |
      | project  | object (optional)  | A project to make: its name and colour, what it starts from, what that is, whether it is work or a test, who made it and the project it is a draft of. | {"type":["object","null"]}  |
      | projects | array (optional)   | The projects a change is for, each by its ID.                                                                                                          | {"type":["array","null"]}   |
      | name     | string (optional)  | The new name of the one project named.                                                                                                                 | {"type":["string","null"]}  |
      | archived | boolean (optional) | Whether they are archived.                                                                                                                             | {"type":["boolean","null"]} |
      | purpose  | string (optional)  | Whether they are work or tests.                                                                                                                        | {"type":["string","null"]}  |
    When a person makes a project, or changes some of theirs
    Then it ends at one of its outcomes in agent-occurrence.v1
      | outcome | classification | what it means                                                                | decided by                   |
      | KEPT    | success        | What was asked is kept, and the list answers with it.                        | answered.status is "KEPT"    |
      | REFUSED | failure        | What was asked isn’t one of these changes. Say which part, and keep nothing. | answered.status is "REFUSED" |
    And it calls its providers
      | step     | provider                             | kind   | takes                                 | spec                                 | what it is asked for                                |
      | answered | sda-authority-transformation-port.v1 | module | arrange-agent-conversation-request.v1 | sda-authority-transformation-port.v1 | Check what was asked, and answer with exactly that. |

  @scenario:make-project @providers:sda-authority-transformation-port.v1
  Scenario: Keep what a project was made from
    Given a name, a colour and what the project starts from
    When a person makes the project
    Then it is known by the ID of the run that made it
    And what it starts from, whether it is a test and who made it are kept with it

    Examples: the fixtures that prove it
      | fixture                              |
      | A project of the agent’s, for a test |
      | A project with only a name           |

  @scenario:arrange-several @providers:sda-authority-transformation-port.v1
  Scenario: Keep one change for several projects
    Given the projects a person selected
    When they archive, restore or sort them
    Then one run keeps the change for all of them

    Examples: the fixtures that prove it
      | fixture                       |
      | Two projects archived at once |
      | A project said to be a test   |

  @scenario:rename-one @providers:sda-authority-transformation-port.v1
  Scenario: Keep a project’s new name
    Given one project and the name typed for it
    When a person renames it
    Then the name is kept, and the project’s ID stays

    Examples: the fixtures that prove it
      | fixture           |
      | A project renamed |

  @scenario:refuse-unsaid @providers:sda-authority-transformation-port.v1
  Scenario: Refuse what isn’t a change to a project
    Given a request that names no project, or says nothing about those it names
    When it is asked
    Then the answer says which part is wrong
    And nothing is kept

    Examples: the fixtures that prove it
      | fixture                           |
      | A change that says nothing        |
      | One name for two projects         |
      | A colour the page doesn’t offer   |

    #@rule answered.said = {contractId:"agent-occurrence.v1",command:"arrange-agent-conversation",conversationId:null}
    #@rule answered.makes = equals(type(project),"object")
    #@rule answered.whole = and(makes,equals(type(project.name),"string"),matches(concat(project.name),"^.{1,60}$"),matches(concat(project.name),"^.*[^ ].*$"),includes(["gold","green","indigo","orchid"],project.color),includes(["software","repository","estate","run","empty","null","undefined"],if(equals(type(project.start),"string"),project.start,type(project.start))),includes(["work","test","null","undefined"],if(equals(type(project.purpose),"string"),project.purpose,type(project.purpose))),includes(["person","agent","null","undefined"],if(equals(type(project.maker),"string"),project.maker,type(project.maker))),or(includes(["null","undefined"],type(project.source)),and(equals(type(project.source),"string"),equals(greater-than(length(concat(project.source)),400),false))),or(includes(["null","undefined"],type(project.draftOf)),matches(concat(project.draftOf),"^[A-Za-z0-9-]{1,120}$")))
    #@rule answered.kept = if(whole,merge({name:project.name,color:project.color},if(equals(type(project.start),"string"),{start:project.start},{}),if(equals(type(project.source),"string"),{source:project.source},{}),if(equals(type(project.purpose),"string"),{purpose:project.purpose},{}),if(equals(type(project.maker),"string"),{maker:project.maker},{}),if(equals(type(project.draftOf),"string"),{draftOf:project.draftOf},{})),{})
    #@rule answered.named = if(equals(type(projects),"array"),projects,[])
    #@rule answered.changes = merge(if(equals(type(name),"string"),{name:name},{}),if(equals(type(archived),"boolean"),{archived:archived},{}),if(equals(type(purpose),"string"),{purpose:purpose},{}))
    #@rule answered.wrong = if(or(equals(length(named),0),greater-than(length(named),200),equals(every(named,x,and(equals(type(x),"string"),matches(concat(if(equals(type(x),"string"),x,"")),"^[A-Za-z0-9-]{1,120}$"))),false)),"AGENT_ARRANGEMENT_PROJECTS_INVALID",if(equals(length(object-entries(changes)),0),"AGENT_ARRANGEMENT_EMPTY",if(and(equals(type(name),"string"),equals(and(matches(name,"^.{1,60}$"),matches(name,"^.*[^ ].*$")),false)),"AGENT_ARRANGEMENT_NAME_INVALID",if(and(equals(type(name),"string"),greater-than(length(named),1)),"AGENT_ARRANGEMENT_NAME_INVALID",if(and(equals(type(purpose),"string"),equals(includes(["work","test"],purpose),false)),"AGENT_ARRANGEMENT_PURPOSE_INVALID",null)))))
    #@rule answered = if(makes,if(whole,merge(said,{status:"KEPT",code:null,project:kept}),merge(said,{status:"REFUSED",code:"AGENT_PROJECT_INVALID",detail:null})),if(equals(type(wrong),"null"),merge(said,{status:"KEPT",code:null,projects:named,changes:changes}),merge(said,{status:"REFUSED",code:"AGENT_REQUEST_INVALID",detail:wrong})))
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","command","conversationId","status","code"],"properties":{"contractId":{"const":"agent-occurrence.v1"},"command":{"const":"arrange-agent-conversation"},"conversationId":{"type":"null"},"status":{"type":"string","enum":["KEPT","REFUSED"]},"code":{"type":["string","null"]},"detail":{"type":["string","null"]},"project":{"type":"object"},"projects":{"type":"array","items":{"type":"string"}},"changes":{"type":"object"}}}
    #@case {"label":"A project of the agent’s, for a test","given":{"project":{"name":"Check a dialog","color":"green","start":"repository","source":"bpmsoftwaresolutions/fpa-score","purpose":"test","maker":"agent"}},"outcome":"KEPT","check":{"command":"arrange-agent-conversation","conversationId":null,"status":"KEPT","code":null,"project":{"name":"Check a dialog","color":"green","start":"repository","source":"bpmsoftwaresolutions/fpa-score","purpose":"test","maker":"agent"}}}
    #@case {"label":"A project with only a name","given":{"project":{"name":"Coding agent verification","color":"indigo"}},"outcome":"KEPT","check":{"command":"arrange-agent-conversation","conversationId":null,"status":"KEPT","code":null,"project":{"name":"Coding agent verification","color":"indigo"}}}
    #@case {"label":"Two projects archived at once","given":{"projects":["p-1","p-2"],"archived":true},"outcome":"KEPT","check":{"command":"arrange-agent-conversation","conversationId":null,"status":"KEPT","code":null,"projects":["p-1","p-2"],"changes":{"archived":true}}}
    #@case {"label":"A project said to be a test","given":{"projects":["p-1"],"purpose":"test"},"outcome":"KEPT","check":{"command":"arrange-agent-conversation","conversationId":null,"status":"KEPT","code":null,"projects":["p-1"],"changes":{"purpose":"test"}}}
    #@case {"label":"A project renamed","given":{"projects":["p-1"],"name":"Order lines"},"outcome":"KEPT","check":{"command":"arrange-agent-conversation","conversationId":null,"status":"KEPT","code":null,"projects":["p-1"],"changes":{"name":"Order lines"}}}
    #@case {"label":"A change that says nothing","given":{"projects":["p-1"]},"outcome":"REFUSED","check":{"command":"arrange-agent-conversation","conversationId":null,"status":"REFUSED","code":"AGENT_REQUEST_INVALID","detail":"AGENT_ARRANGEMENT_EMPTY"}}
    #@case {"label":"One name for two projects","given":{"projects":["p-1","p-2"],"name":"Order lines"},"outcome":"REFUSED","check":{"command":"arrange-agent-conversation","conversationId":null,"status":"REFUSED","code":"AGENT_REQUEST_INVALID","detail":"AGENT_ARRANGEMENT_NAME_INVALID"}}
    #@case {"label":"A colour the page doesn’t offer","given":{"project":{"name":"Order lines","color":"red"}},"outcome":"REFUSED","check":{"command":"arrange-agent-conversation","conversationId":null,"status":"REFUSED","code":"AGENT_PROJECT_INVALID","detail":null}}
