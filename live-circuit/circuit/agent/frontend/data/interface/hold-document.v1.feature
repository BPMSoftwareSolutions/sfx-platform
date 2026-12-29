@capability:hold-document.v1
Feature: Hold a document to its contract
  As an engineer
  I want every request, answer and outcome held to its contract
  So that nothing broken is sent, and nothing broken is shown as though it were sound.

  A request is what a press sends. An answer is what a provider gave. An outcome is what a press came to. The contract check finds each place a document departs from its contract. What follows from that is decided here, for every part of the page.

  Background:
    Given the input held-document-request.v1
      | field      | type   | what it is                                                                                      | schema |
      | kind       | string | What the document is: a request, an answer or an outcome.                                       | {"type":"string","enum":["request","answer","outcome"]} |
      | contract   | string | The contract it is held to, by its id.                                                          | {"type":"string","minLength":1,"maxLength":200} |
      | departures | array  | Each place it departs, and why, as the contract check says it; null when it couldn’t be checked. | {"type":["array","null"],"items":{"type":"string","minLength":1}} |
    When Hold a document to its contract: say whether it holds, and what is shown when it doesn’t.
    Then it ends at one of its outcomes in held-document.v1
      | outcome     | classification | what it means                                                              | decided by |
      | HOLDS       | success        | Nothing in it departs from its contract.                                   | held.status is "HOLDS" |
      | NOT_CHECKED | success        | Its contract couldn’t be read. The page goes on as its own checks allow.   | held.status is "NOT_CHECKED" |
      | DEPARTS     | failure        | Something in it departs from its contract. A code names what it was.       | held.status is "DEPARTS" |
    And it calls its providers
      | step | provider                             | kind   | takes               | spec                                 | what it is asked for |
      | held | sda-authority-transformation-port.v1 | module | held-document-request.v1 | sda-authority-transformation-port.v1 | Work out whether the document holds, by the rules below. |

  @scenario:document-holds @providers:sda-authority-transformation-port.v1
  Scenario: Go on with a document that holds
    Given nothing in a document departs from its contract
    When the page holds it
    Then the page goes on with it as it is

    Examples: the fixtures that prove it
      | fixture |
      | A request that holds |
      | An answer that holds |
      | An outcome that holds |

  @scenario:request-departs @providers:sda-authority-transformation-port.v1
  Scenario: Stop a request that breaks its contract
    Given what I press would send a request that breaks its contract
    When I press it
    Then nothing is sent
    And the page shows REQUEST_DEPARTS_FROM_CONTRACT, with the first place that departs and why

    Examples: the fixtures that prove it
      | fixture |
      | A message that is too long |
      | A request that is no document |

  @scenario:answer-departs @providers:sda-authority-transformation-port.v1
  Scenario: Withhold an answer that breaks its contract
    Given a provider’s answer breaks its contract
    When the page would show it
    Then the page doesn’t show it, and its code is ANSWER_DEPARTS_FROM_CONTRACT
    And the browser’s console names each place that departs, and none of its values

    Examples: the fixtures that prove it
      | fixture |
      | An answer with two places that depart |
      | An answer whose reason has a colon in it |

  @scenario:outcome-departs @providers:sda-authority-transformation-port.v1
  Scenario: Keep what a press did when its outcome breaks the contract
    Given what a press came to breaks its contract
    When the page holds it
    Then what the press did and what the screen shows stay as they are
    And the browser’s console names OUTCOME_DEPARTS_FROM_CONTRACT and each place that departs, and none of its values

    Examples: the fixtures that prove it
      | fixture |
      | An outcome that departs |

  @scenario:contract-unread @providers:sda-authority-transformation-port.v1
  Scenario: Go on when a contract can’t be read
    Given a document’s contract couldn’t be read
    When the page holds the document
    Then the page goes on with it as its own checks allow
    And it asks for the contract again the next time

    Examples: the fixtures that prove it
      | fixture |
      | A request whose contract couldn’t be read |

  #@rule held.status = if(equals(type(departures),"null"),"NOT_CHECKED",if(greater-than(length(departures),0),"DEPARTS","HOLDS"))
  #@rule held.found = if(equals(status,"DEPARTS"),departures,[])
  #@rule held.code = if(equals(status,"DEPARTS"),if(equals(kind,"request"),"REQUEST_DEPARTS_FROM_CONTRACT",if(equals(kind,"answer"),"ANSWER_DEPARTS_FROM_CONTRACT","OUTCOME_DEPARTS_FROM_CONTRACT")),null)
  #@rule held.places = flat-map(found,line,map(matches-all(line,"^(?:(?!: )[^\n])+"),part,part.match))
  #@rule held.reason = find(found,line,true)
  #@rule held.says = if(and(equals(status,"DEPARTS"),equals(kind,"request")),concat(code," · ",if(matches(reason,"\\$\\.[\\s\\S]*"),slice(reason,2,length(reason)),if(matches(reason,"\\$[\\s\\S]*"),slice(reason,1,length(reason)),reason))),null)
  #@rule held = {contractId:"held-document.v1",status:status,kind:kind,contract:contract,code:code,says:says,places:places}
  #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","kind","contract","code","says","places"],"properties":{"contractId":{"const":"held-document.v1"},"status":{"type":"string","enum":["HOLDS","NOT_CHECKED","DEPARTS"],"description":"Whether the document holds to its contract."},"kind":{"type":"string","enum":["request","answer","outcome"],"description":"What the document is."},"contract":{"type":"string","description":"The contract it was held to."},"code":{"enum":["REQUEST_DEPARTS_FROM_CONTRACT","ANSWER_DEPARTS_FROM_CONTRACT","OUTCOME_DEPARTS_FROM_CONTRACT",null],"description":"What a document that departs is named by; null when it goes on."},"says":{"type":["string","null"],"description":"What the page shows of a request that departs: its code, the first place and why. It can hold the start of a value, so only the person who wrote the request sees it."},"places":{"type":"array","items":{"type":"string"},"description":"Each place that departs, with none of its values."}}}
  #@case {"label":"A request that holds","given":{"kind":"request","contract":"agent-conversation-press.v1","departures":[]},"outcome":"HOLDS","check":{"status":"HOLDS","kind":"request","contract":"agent-conversation-press.v1","code":null,"says":null,"places":[]}}
  #@case {"label":"An answer that holds","given":{"kind":"answer","contract":"agent-conversation-list.v1","departures":[]},"outcome":"HOLDS","check":{"status":"HOLDS","kind":"answer","contract":"agent-conversation-list.v1","code":null,"says":null,"places":[]}}
  #@case {"label":"An outcome that holds","given":{"kind":"outcome","contract":"project-place.v1","departures":[]},"outcome":"HOLDS","check":{"status":"HOLDS","kind":"outcome","contract":"project-place.v1","code":null,"says":null,"places":[]}}
  #@case {"label":"A message that is too long","given":{"kind":"request","contract":"agent-conversation-press.v1","departures":["$.text: longer than 8000"]},"outcome":"DEPARTS","check":{"status":"DEPARTS","kind":"request","contract":"agent-conversation-press.v1","code":"REQUEST_DEPARTS_FROM_CONTRACT","says":"REQUEST_DEPARTS_FROM_CONTRACT · text: longer than 8000","places":["$.text"]}}
  #@case {"label":"A request that is no document","given":{"kind":"request","contract":"project-file.v1","departures":["$: not an object"]},"outcome":"DEPARTS","check":{"status":"DEPARTS","kind":"request","contract":"project-file.v1","code":"REQUEST_DEPARTS_FROM_CONTRACT","says":"REQUEST_DEPARTS_FROM_CONTRACT · : not an object","places":["$"]}}
  #@case {"label":"An answer with two places that depart","given":{"kind":"answer","contract":"circuit-catalog.v1","departures":["$.capabilities[0].definitionDigest: does not match its pattern","$.count: missing"]},"outcome":"DEPARTS","check":{"status":"DEPARTS","kind":"answer","contract":"circuit-catalog.v1","code":"ANSWER_DEPARTS_FROM_CONTRACT","says":null,"places":["$.capabilities[0].definitionDigest","$.count"]}}
  #@case {"label":"An answer whose reason has a colon in it","given":{"kind":"answer","contract":"agent-conversation.v1","departures":["$.turns[2].state: not one of running: working, done"]},"outcome":"DEPARTS","check":{"status":"DEPARTS","kind":"answer","contract":"agent-conversation.v1","code":"ANSWER_DEPARTS_FROM_CONTRACT","says":null,"places":["$.turns[2].state"]}}
  #@case {"label":"An outcome that departs","given":{"kind":"outcome","contract":"page-run.v1","departures":["$.project: longer than 120"]},"outcome":"DEPARTS","check":{"status":"DEPARTS","kind":"outcome","contract":"page-run.v1","code":"OUTCOME_DEPARTS_FROM_CONTRACT","says":null,"places":["$.project"]}}
  #@case {"label":"A request whose contract couldn’t be read","given":{"kind":"request","contract":"project-file.v1","departures":null},"outcome":"NOT_CHECKED","check":{"status":"NOT_CHECKED","kind":"request","contract":"project-file.v1","code":null,"says":null,"places":[]}}
