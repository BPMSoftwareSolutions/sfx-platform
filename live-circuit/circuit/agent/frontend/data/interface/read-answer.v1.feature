@capability:read-answer.v1
Feature: Show what a read answered, or say why it can’t
  As an engineer
  I want every read to show its answer or say why there is none
  So that I never take a read that failed for one that found nothing.

  Every part of the page that reads something asks here what came back. A read is answered, or the page names the code of what went wrong.

  Background:
    Given the input read-answer-request.v1
      | field | type   | what it is                                                                                         | schema |
      | reply | object | What answered, by its HTTP status and its body; null when nothing did.                              | {"type":["object","null"],"additionalProperties":false,"required":["status","body"],"properties":{"status":{"type":"integer","minimum":100,"maximum":599},"body":{}}} |
      | held  | object | Whether the answer holds to its contract, as held-document.v1 says it; null when it wasn’t held.    | {"type":["object","null"],"required":["contractId","status","code"],"properties":{"contractId":{"const":"held-document.v1"},"status":{"enum":["HOLDS","NOT_CHECKED","DEPARTS"]},"code":{"type":["string","null"]}}} |
    When Show what a read answered, or say why it can’t: name what came back, and the code of what went wrong.
    Then it ends at one of its outcomes in read-answer.v1
      | outcome       | classification | what it means                                                                          | decided by |
      | ANSWERED      | success        | The read was answered, and the answer can be shown.                                    | read.status is "ANSWERED" |
      | NOT_PUBLISHED | failure        | The catalogue doesn’t publish the command the read needs.                              | read.status is "NOT_PUBLISHED" |
      | REFUSED       | failure        | The API refused the read. Its code says why.                                           | read.status is "REFUSED" |
      | DEPARTED      | failure        | The answer breaks its contract, or holds nothing that can be read. It is not shown.    | read.status is "DEPARTED" |
      | UNREACHABLE   | failure        | Nothing answered.                                                                      | read.status is "UNREACHABLE" |
    And it calls its providers
      | step | provider                             | kind   | takes         | spec                                 | what it is asked for |
      | read | sda-authority-transformation-port.v1 | module | read-answer-request.v1 | sda-authority-transformation-port.v1 | Work out what came back, by the rules below. |

  @scenario:read-answered @providers:sda-authority-transformation-port.v1
  Scenario: Show what a read answered
    Given a read was answered, and nothing in the answer breaks its contract
    When the page would show the answer
    Then it shows it

    Examples: the fixtures that prove it
      | fixture |
      | An answer that holds to its contract |
      | An answer that wasn’t held to one |
      | An answer whose contract couldn’t be read |

  @scenario:read-not-published @providers:sda-authority-transformation-port.v1
  Scenario: Say that a read is not available yet
    Given the catalogue doesn’t publish the command a read needs
    When the page would show the answer
    Then it says Not available yet where it names the command, and names the code everywhere else

    Examples: the fixtures that prove it
      | fixture |
      | An operation that isn’t declared |
      | A capability that isn’t found |
      | A live circuit’s capability that isn’t found |
      | A capability that isn’t declared |

  @scenario:read-refused @providers:sda-authority-transformation-port.v1
  Scenario: Name why a read was refused
    Given the API refuses a read
    When the page would show the answer
    Then it names the code the API gave
    And where the API gave none, it names the HTTP status

    Examples: the fixtures that prove it
      | fixture |
      | A refusal with its code |
      | A refusal with its code inside its error |
      | A refusal whose error is its code |
      | A refusal with no code |
      | A refusal with no body |

  @scenario:read-departs @providers:sda-authority-transformation-port.v1
  Scenario: Withhold an answer that can’t be shown
    Given a read was answered with what its contract doesn’t allow, or with nothing that can be read
    When the page would show the answer
    Then it names ANSWER_DEPARTS_FROM_CONTRACT and shows none of the answer

    Examples: the fixtures that prove it
      | fixture |
      | An answer that breaks its contract |
      | An answer with nothing in it |

  @scenario:read-unreachable @providers:sda-authority-transformation-port.v1
  Scenario: Say that nothing answered
    Given nothing answers a read
    When the page would show the answer
    Then it names API_UNREACHABLE

    Examples: the fixtures that prove it
      | fixture |
      | Nothing answered |

  #@rule read.http = lookup(reply,"status")
  #@rule read.body = lookup(reply,"body")
  #@rule read.error = lookup(body,"error")
  #@rule read.named = find([lookup(body,"code"),lookup(error,"code"),error],word,and(equals(type(word),"string"),greater-than(length(if(equals(type(word),"string"),word,"")),0)))
  #@rule read.broken = or(equals(lookup(held,"status"),"DEPARTS"),equals(type(body),"null"))
  #@rule read.status = if(equals(type(reply),"null"),"UNREACHABLE",if(equals(http,200),if(broken,"DEPARTED","ANSWERED"),if(includes(["OPERATION_NOT_DECLARED","CAPABILITY_NOT_FOUND","LIVE_CIRCUIT_CAPABILITY_NOT_FOUND","CAPABILITY_NOT_DECLARED"],named),"NOT_PUBLISHED","REFUSED")))
  #@rule read.code = if(equals(status,"ANSWERED"),null,if(equals(status,"UNREACHABLE"),"API_UNREACHABLE",if(equals(status,"DEPARTED"),"ANSWER_DEPARTS_FROM_CONTRACT",if(equals(type(named),"string"),named,concat("HTTP_",http)))))
  #@rule read = {contractId:"read-answer.v1",status:status,code:code,state:if(equals(status,"ANSWERED"),"read",if(equals(status,"NOT_PUBLISHED"),"absent","refused")),http:http}
  #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","code","state","http"],"properties":{"contractId":{"const":"read-answer.v1"},"status":{"type":"string","enum":["ANSWERED","NOT_PUBLISHED","REFUSED","DEPARTED","UNREACHABLE"],"description":"What came back."},"code":{"type":["string","null"],"minLength":1,"description":"The code the page names; null when the read was answered."},"state":{"type":"string","enum":["read","absent","refused"],"description":"How the screen keeps it: absent says Not available yet, and refused names the code."},"http":{"type":["integer","null"],"description":"The HTTP status it came with; null when nothing answered."}}}
  #@case {"label":"An answer that holds to its contract","given":{"reply":{"status":200,"body":{"conversations":[]}},"held":{"contractId":"held-document.v1","status":"HOLDS","code":null}},"outcome":"ANSWERED","check":{"status":"ANSWERED","code":null,"state":"read","http":200}}
  #@case {"label":"An answer that wasn’t held to one","given":{"reply":{"status":200,"body":{"code":"NAMED_IN_AN_ANSWER"}},"held":null},"outcome":"ANSWERED","check":{"status":"ANSWERED","code":null,"state":"read","http":200}}
  #@case {"label":"An answer whose contract couldn’t be read","given":{"reply":{"status":200,"body":{"runId":"r"}},"held":{"contractId":"held-document.v1","status":"NOT_CHECKED","code":null}},"outcome":"ANSWERED","check":{"status":"ANSWERED","code":null,"state":"read","http":200}}
  #@case {"label":"An operation that isn’t declared","given":{"reply":{"status":404,"body":{"code":"OPERATION_NOT_DECLARED"}},"held":null},"outcome":"NOT_PUBLISHED","check":{"status":"NOT_PUBLISHED","code":"OPERATION_NOT_DECLARED","state":"absent","http":404}}
  #@case {"label":"A capability that isn’t found","given":{"reply":{"status":404,"body":{"error":{"code":"CAPABILITY_NOT_FOUND"}}},"held":null},"outcome":"NOT_PUBLISHED","check":{"status":"NOT_PUBLISHED","code":"CAPABILITY_NOT_FOUND","state":"absent","http":404}}
  #@case {"label":"A live circuit’s capability that isn’t found","given":{"reply":{"status":404,"body":{"error":"LIVE_CIRCUIT_CAPABILITY_NOT_FOUND"}},"held":null},"outcome":"NOT_PUBLISHED","check":{"status":"NOT_PUBLISHED","code":"LIVE_CIRCUIT_CAPABILITY_NOT_FOUND","state":"absent","http":404}}
  #@case {"label":"A capability that isn’t declared","given":{"reply":{"status":422,"body":{"code":"CAPABILITY_NOT_DECLARED"}},"held":null},"outcome":"NOT_PUBLISHED","check":{"status":"NOT_PUBLISHED","code":"CAPABILITY_NOT_DECLARED","state":"absent","http":422}}
  #@case {"label":"A refusal with its code","given":{"reply":{"status":403,"body":{"code":"NOT_YOURS"}},"held":null},"outcome":"REFUSED","check":{"status":"REFUSED","code":"NOT_YOURS","state":"refused","http":403}}
  #@case {"label":"A refusal with its code inside its error","given":{"reply":{"status":409,"body":{"error":{"code":"SNAPSHOT_CHANGED"}}},"held":null},"outcome":"REFUSED","check":{"status":"REFUSED","code":"SNAPSHOT_CHANGED","state":"refused","http":409}}
  #@case {"label":"A refusal whose error is its code","given":{"reply":{"status":401,"body":{"error":"UNAUTHENTICATED"}},"held":null},"outcome":"REFUSED","check":{"status":"REFUSED","code":"UNAUTHENTICATED","state":"refused","http":401}}
  #@case {"label":"A refusal with no code","given":{"reply":{"status":503,"body":{}},"held":null},"outcome":"REFUSED","check":{"status":"REFUSED","code":"HTTP_503","state":"refused","http":503}}
  #@case {"label":"A refusal with no body","given":{"reply":{"status":502,"body":null},"held":null},"outcome":"REFUSED","check":{"status":"REFUSED","code":"HTTP_502","state":"refused","http":502}}
  #@case {"label":"An answer that breaks its contract","given":{"reply":{"status":200,"body":{"conversations":"none"}},"held":{"contractId":"held-document.v1","status":"DEPARTS","code":"ANSWER_DEPARTS_FROM_CONTRACT"}},"outcome":"DEPARTED","check":{"status":"DEPARTED","code":"ANSWER_DEPARTS_FROM_CONTRACT","state":"refused","http":200}}
  #@case {"label":"An answer with nothing in it","given":{"reply":{"status":200,"body":null},"held":null},"outcome":"DEPARTED","check":{"status":"DEPARTED","code":"ANSWER_DEPARTS_FROM_CONTRACT","state":"refused","http":200}}
  #@case {"label":"Nothing answered","given":{"reply":null,"held":null},"outcome":"UNREACHABLE","check":{"status":"UNREACHABLE","code":"API_UNREACHABLE","state":"refused","http":null}}
