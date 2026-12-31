@capability:find-contract-uses
Feature: Find what uses a contract in my projects
  As an engineer
  I want every circuit that takes or returns a contract found across my projects
  So that I know what a change to it reaches before I make it.

  Each project is read at the version it stands at. A use names the file, its digest and the place that says so.
  A project whose uses aren't kept with that version is named as not known, so it can be read as it is saved instead.
  How much each project's own files leave open is said too. Nothing is guessed.
  The person is whoever runs this. Nobody can name someone else.

  Background:
    Given the input find-contract-uses-request.v1
      | field    | type         | what it is                                                    | schema                                                      |
      | contract | string       | The contract, by its whole name.                              | {"type":"string","pattern":"^[-._:/A-Za-z0-9]{1,200}$"}     |
      | branch   | string       | The line of versions to look in, main unless I say otherwise. | {"type":"string","pattern":"^[-a-z0-9]{1,40}$"}             |
      | without  | string, null | A project to leave out, because I have it open.               | {"type":["string","null"],"pattern":"^[-A-Za-z0-9]{1,80}$"} |
    When I look for what uses it
    Then it ends at one of its outcomes in find-contract-uses-result.v1
      | outcome     | classification | what it means                                                               | decided by                       |
      | FOUND       | success        | I see each circuit that takes, returns or defines it, project by project.   | answered.status is "FOUND"       |
      | NOT_USED    | success        | No project whose uses are known uses it. I see which projects aren't known. | answered.status is "NOT_USED"    |
      | REFUSED     | failure        | The person asking can't be told. I see why, and MongoDB wasn't opened.      | answered.status is "REFUSED"     |
      | UNAVAILABLE | failure        | MongoDB didn't answer. I see why.                                           | answered.status is "UNAVAILABLE" |
    And it calls its providers
      | step     | provider                             | kind     | takes                             | spec                                 | what it is asked for                                                                             |
      | caller   | sfx-mongodb-project-caller-port.v1   | platform | capability                        | sfx-mongodb-project-caller-port.v1   | Find the one person running this now.                                                            |
      | checked  | sda-authority-transformation-port.v1 | platform | caller                            | sda-authority-transformation-port.v1 | Say whether the person is known.                                                                 |
      | found    | sfx-mongodb-project-uses-port.v1     | platform | person, branch, contract, without | sfx-mongodb-project-uses-port.v1     | Only when checked.status is "READY", find the uses kept with the version each project stands at. |
      | answered | sda-authority-transformation-port.v1 | platform | contract, checked, found          | sda-authority-transformation-port.v1 | Say what uses it, and what isn't known.                                                          |

  @scenario:used @providers:sfx-mongodb-project-caller-port.v1,sda-authority-transformation-port.v1,sfx-mongodb-project-uses-port.v1
  Scenario: Find a contract another project uses
    Given a circuit in another project takes or returns the contract
    When I look for what uses it
    Then I see the circuit, the file and the place that says so, and the fixtures that name it
    And the project I have open is left out

    Examples: the fixtures that prove it
      | fixture                     |
      | Used in one of two projects |

  @scenario:not-used @providers:sfx-mongodb-project-caller-port.v1,sda-authority-transformation-port.v1,sfx-mongodb-project-uses-port.v1
  Scenario: Hear that nothing known uses it
    Given no project whose uses are known takes or returns the contract
    When I look for what uses it
    Then I see that none does, and which projects aren't known

    Examples: the fixtures that prove it
      | fixture                         |
      | Used nowhere                    |
      | A version kept without its uses |

  @scenario:not-told @providers:sfx-mongodb-project-caller-port.v1,sda-authority-transformation-port.v1
  Scenario: Be told when the person can't be told
    Given two people look at the same moment
    When I look for what uses it
    Then I see why, and MongoDB isn't opened

    Examples: the fixtures that prove it
      | fixture            |
      | Two people at once |

  @scenario:no-answer @providers:sfx-mongodb-project-caller-port.v1,sda-authority-transformation-port.v1,sfx-mongodb-project-uses-port.v1
  Scenario: Be told when MongoDB doesn't answer
    Given MongoDB doesn't answer
    When I look for what uses it
    Then I see why, and nothing is said about my projects

    Examples: the fixtures that prove it
      | fixture   |
      | No answer |

    #@const caller.capability = "find-contract-uses"
    #@rule checked.known = and(equals(caller.answered,true),equals(caller.people,1),equals(type(caller.person),"string"))
    #@rule checked = {status:if(known,"READY","REFUSED"),code:if(known,null,"PROJECT_CALLER_NOT_CONFIRMED"),person:if(known,caller.person,null)}
    #@map found.person = checked.person
    #@map found.branch = branch
    #@map found.contract = contract
    #@map found.without = without
    #@rule answered.read = equals(found.answered,true)
    #@rule answered.projects = if(read,found.projects,[])
    #@rule answered.status = if(equals(checked.status,"READY"),if(read,if(some(projects,p,greater-than(length(p.uses),0)),"FOUND","NOT_USED"),"UNAVAILABLE"),"REFUSED")
    #@rule answered = {contractId:"find-contract-uses-result.v1",status:status,code:if(equals(status,"REFUSED"),checked.code,if(equals(status,"UNAVAILABLE"),if(equals(type(found.code),"string"),found.code,"MONGODB_NOT_CONFIRMED"),null)),contract:contract,projects:if(read,projects,null),more:if(read,found.more,false)}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","code","contract","projects","more"],"properties":{"contractId":{"const":"find-contract-uses-result.v1"},"status":{"enum":["FOUND","NOT_USED","REFUSED","UNAVAILABLE"]},"code":{"type":["string","null"]},"contract":{"type":"string"},"projects":{"type":["array","null"],"items":{"type":"object","additionalProperties":false,"required":["project","version","generation","at","known","open","fixtures","uses"],"properties":{"project":{"type":"string","minLength":1},"version":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"},"generation":{"type":"integer","minimum":0},"at":{"type":["string","null"]},"known":{"type":"boolean"},"open":{"type":"integer","minimum":0},"fixtures":{"type":"integer","minimum":0},"uses":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["relation","id","of","file","digest","at","form","defined"],"properties":{"relation":{"enum":["takes","returns","defines"]},"id":{"type":"string","minLength":1},"of":{"type":["string","null"]},"file":{"type":"string","minLength":1},"digest":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"},"at":{"type":"string","minLength":1},"form":{"enum":["schema","fields",null]},"defined":{"type":["string","null"],"pattern":"^sha256:[0-9a-f]{64}$"}}}}}}},"more":{"type":"boolean"}}}
    #@case {"label":"Used in one of two projects","given":{"contract":"check-saved-project-result.v1","branch":"main","without":null},"answers":{"caller":{"answered":true,"people":1,"person":"00000000-0000-4000-8000-000000000001"},"found":{"answered":true,"projects":[{"project":"45ae1c57-646e-03e0-f683-9e305bf1f3f1","version":"sha256:12fef0bfc9a11b0c1e33d1dce793fb91c0f894398d4602cff75b2161351cf31f","generation":1,"at":"2026-12-31T01:58:01.078Z","known":true,"open":0,"fixtures":0,"uses":[]},{"project":"d216a021-544d-8359-2853-07957657de81","version":"sha256:3a53dac36854fe90ce0be12d97cf9e9521e4785adcd01e789f377f129054ec25","generation":2,"at":"2026-12-31T01:57:48.602Z","known":true,"open":0,"fixtures":2,"uses":[{"relation":"returns","id":"check-saved-project","of":"check-saved-project","file":"features/check-saved-project.feature","digest":"sha256:bbbe67abe171af7f3afad46c8405d20e1399ed49f1151a66825432fbcf13e0c1","at":"line:17","form":null,"defined":null}]}],"more":false}},"outcome":"FOUND","check":{"status":"FOUND","code":null,"projects":[{"project":"45ae1c57-646e-03e0-f683-9e305bf1f3f1","version":"sha256:12fef0bfc9a11b0c1e33d1dce793fb91c0f894398d4602cff75b2161351cf31f","generation":1,"at":"2026-12-31T01:58:01.078Z","known":true,"open":0,"fixtures":0,"uses":[]},{"project":"d216a021-544d-8359-2853-07957657de81","version":"sha256:3a53dac36854fe90ce0be12d97cf9e9521e4785adcd01e789f377f129054ec25","generation":2,"at":"2026-12-31T01:57:48.602Z","known":true,"open":0,"fixtures":2,"uses":[{"relation":"returns","id":"check-saved-project","of":"check-saved-project","file":"features/check-saved-project.feature","digest":"sha256:bbbe67abe171af7f3afad46c8405d20e1399ed49f1151a66825432fbcf13e0c1","at":"line:17","form":null,"defined":null}]}],"more":false}}
    #@case {"label":"Used nowhere","given":{"contract":"nobody-uses-this.v1","branch":"main","without":null},"answers":{"caller":{"answered":true,"people":1,"person":"00000000-0000-4000-8000-000000000001"},"found":{"answered":true,"projects":[{"project":"45ae1c57-646e-03e0-f683-9e305bf1f3f1","version":"sha256:12fef0bfc9a11b0c1e33d1dce793fb91c0f894398d4602cff75b2161351cf31f","generation":1,"at":"2026-12-31T01:58:01.078Z","known":true,"open":0,"fixtures":0,"uses":[]},{"project":"d216a021-544d-8359-2853-07957657de81","version":"sha256:3a53dac36854fe90ce0be12d97cf9e9521e4785adcd01e789f377f129054ec25","generation":2,"at":"2026-12-31T01:57:48.602Z","known":true,"open":0,"fixtures":0,"uses":[]}],"more":false}},"outcome":"NOT_USED","check":{"status":"NOT_USED","code":null,"projects":[{"project":"45ae1c57-646e-03e0-f683-9e305bf1f3f1","version":"sha256:12fef0bfc9a11b0c1e33d1dce793fb91c0f894398d4602cff75b2161351cf31f","generation":1,"at":"2026-12-31T01:58:01.078Z","known":true,"open":0,"fixtures":0,"uses":[]},{"project":"d216a021-544d-8359-2853-07957657de81","version":"sha256:3a53dac36854fe90ce0be12d97cf9e9521e4785adcd01e789f377f129054ec25","generation":2,"at":"2026-12-31T01:57:48.602Z","known":true,"open":0,"fixtures":0,"uses":[]}],"more":false}}
    #@case {"label":"A version kept without its uses","given":{"contract":"check-saved-project-result.v1","branch":"main","without":"45ae1c57-646e-03e0-f683-9e305bf1f3f1"},"answers":{"caller":{"answered":true,"people":1,"person":"00000000-0000-4000-8000-000000000001"},"found":{"answered":true,"projects":[{"project":"d216a021-544d-8359-2853-07957657de81","version":"sha256:c2311d5c7aaea9350faf0015aa956d65bcbc56726d19bbe5181f5f425867f869","generation":3,"at":"2026-12-31T01:58:01.252Z","known":false,"open":0,"fixtures":0,"uses":[]}],"more":false}},"outcome":"NOT_USED","check":{"status":"NOT_USED","code":null,"projects":[{"project":"d216a021-544d-8359-2853-07957657de81","version":"sha256:c2311d5c7aaea9350faf0015aa956d65bcbc56726d19bbe5181f5f425867f869","generation":3,"at":"2026-12-31T01:58:01.252Z","known":false,"open":0,"fixtures":0,"uses":[]}],"more":false}}
    #@case {"label":"Two people at once","given":{"contract":"check-saved-project-result.v1","branch":"main","without":null},"answers":{"caller":{"answered":true,"people":2,"person":"00000000-0000-4000-8000-000000000001"}},"outcome":"REFUSED","check":{"status":"REFUSED","code":"PROJECT_CALLER_NOT_CONFIRMED","projects":null,"more":false}}
    #@case {"label":"No answer","given":{"contract":"check-saved-project-result.v1","branch":"main","without":null},"answers":{"caller":{"answered":true,"people":1,"person":"00000000-0000-4000-8000-000000000001"},"found":{"answered":false,"code":"MONGODB_NOT_REACHED"}},"outcome":"UNAVAILABLE","check":{"status":"UNAVAILABLE","code":"MONGODB_NOT_REACHED","projects":null,"more":false}}
